import browser from 'webextension-polyfill';
import { db } from '@/lib/db';
import { storage } from '@/lib/storage';
import { STORAGE_KEYS, SYNC_STORAGE_KEYS } from '@/constants/storage_keys';
import { CURRENT_SCHEMA_VERSION } from '@/lib/migrations';
import type { Settings, Wallpaper } from '@/types';
import { sha256Hex } from './crypto';
import {
    ensureSyncMetadataForExistingRows,
    runWithSyncSuppressed,
} from './tracker';
import {
    STRUCTURED_SYNCED_TABLES,
    SYNCED_TABLES,
    type StructuredSyncedTableName,
    type SyncRecordMeta,
    type SyncStatePayload,
    type SyncedEntityRecord,
    type WallpaperBlobPayload,
    type WallpaperSyncMeta,
} from './types';

import {
    mergeSyncStates as mergeSyncStatesPure,
    TOMBSTONE_TTL_MS,
    type MergeResult,
} from './merge-pure';

export type { MergeResult };

export function mergeSyncStates(local: SyncStatePayload, remote: SyncStatePayload): MergeResult {
    return mergeSyncStatesPure(local, remote, CURRENT_SCHEMA_VERSION);
}

const syncBroadcastChannel =
    typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('aure_sync') : null;

export function broadcastSyncDataApplied() {
    syncBroadcastChannel?.postMessage({ type: 'SYNC_DATA_APPLIED', at: Date.now() });
}

export async function getOrCreateDeviceId(): Promise<string> {
    const existing = await storage.get<string>(SYNC_STORAGE_KEYS.deviceId);
    if (existing) return existing;

    const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    await storage.set(SYNC_STORAGE_KEYS.deviceId, id);
    return id;
}



export async function buildLocalSyncState(): Promise<SyncStatePayload> {
    await ensureSyncMetadataForExistingRows(db);

    const deviceId = await getOrCreateDeviceId();
    const settings = await storage.get<Settings>(STORAGE_KEYS.settings);
    let settingsMeta = (await storage.get<Record<string, number>>(SYNC_STORAGE_KEYS.settingsMeta)) ?? {};

    if (settings) {
        let metaChanged = false;
        const nextMeta = { ...settingsMeta };
        for (const key of Object.keys(settings)) {
            if (typeof nextMeta[key] !== 'number') {
                nextMeta[key] = Date.now();
                metaChanged = true;
            }
        }
        if (metaChanged) {
            settingsMeta = nextMeta;
            await storage.set(SYNC_STORAGE_KEYS.settingsMeta, settingsMeta);
        }
    }

    const allMeta = await db.syncRecords.toArray();
    const metaByTable = new Map<string, SyncRecordMeta[]>();
    const metaByTableAndLocalKey = new Map<string, SyncRecordMeta>();
    for (const meta of allMeta) {
        const list = metaByTable.get(meta.table) ?? [];
        list.push(meta);
        metaByTable.set(meta.table, list);
        metaByTableAndLocalKey.set(`${meta.table}:${meta.localKey}`, meta);
    }

    // Build task localId -> syncId map for pomodoroHistory FK resolution
    const taskSyncIdByLocalId = new Map<number, string>();
    for (const taskMeta of metaByTable.get('pomodoroTasks') ?? []) {
        const numericId = Number(taskMeta.localKey);
        if (!Number.isNaN(numericId)) {
            taskSyncIdByLocalId.set(numericId, taskMeta.syncId);
        }
    }

    const now = Date.now();
    const tables = {} as Record<StructuredSyncedTableName, SyncedEntityRecord[]>;

    for (const tableName of STRUCTURED_SYNCED_TABLES) {
        const rows = (await db.table(tableName).toArray()) as Array<Record<string, unknown>>;
        const records: SyncedEntityRecord[] = [];
        const seenSyncIds = new Set<string>();

        for (const row of rows) {
            const localKey = String(row.id);
            const meta = metaByTableAndLocalKey.get(`${tableName}:${localKey}`);
            if (!meta) continue;

            seenSyncIds.add(meta.syncId);
            const record: SyncedEntityRecord = {
                syncId: meta.syncId,
                updatedAt: meta.updatedAt,
                deletedAt: null,
                data: row,
            };

            if (tableName === 'pomodoroHistory' && typeof row.taskId === 'number') {
                const taskSyncId = taskSyncIdByLocalId.get(row.taskId);
                if (taskSyncId) {
                    record.taskSyncId = taskSyncId;
                }
            }

            records.push(record);
        }

        // Include tombstones within retention window
        for (const meta of metaByTable.get(tableName) ?? []) {
            if (
                meta.deletedAt !== null &&
                !seenSyncIds.has(meta.syncId) &&
                now - meta.deletedAt <= TOMBSTONE_TTL_MS
            ) {
                records.push({
                    syncId: meta.syncId,
                    updatedAt: meta.updatedAt,
                    deletedAt: meta.deletedAt,
                    data: null,
                });
            }
        }

        tables[tableName] = records;
    }

    // Build wallpaper metadata (without heavy base64 strings)
    const wallpapers: WallpaperSyncMeta[] = [];
    const wallpaperRows = await db.wallpapers.toArray();
    const seenWallpaperIds = new Set<string>();

    for (const wp of wallpaperRows) {
        const meta = metaByTableAndLocalKey.get(`wallpapers:${wp.id}`);
        if (!meta) continue;
        seenWallpaperIds.add(meta.syncId);

        wallpapers.push({
            syncId: meta.syncId,
            name: wp.name,
            description: wp.description,
            variantNames: wp.variantNames,
            lightHash: wp.variants.light ? await sha256Hex(wp.variants.light) : undefined,
            darkHash: wp.variants.dark ? await sha256Hex(wp.variants.dark) : undefined,
            updatedAt: meta.updatedAt,
            deletedAt: null,
        });
    }

    for (const meta of metaByTable.get('wallpapers') ?? []) {
        if (
            meta.deletedAt !== null &&
            !seenWallpaperIds.has(meta.syncId) &&
            now - meta.deletedAt <= TOMBSTONE_TTL_MS
        ) {
            wallpapers.push({
                syncId: meta.syncId,
                name: '',
                updatedAt: meta.updatedAt,
                deletedAt: meta.deletedAt,
            });
        }
    }

    return {
        formatVersion: 1,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        exportedAt: now,
        deviceId,
        settings: settings
            ? {
                  values: settings,
                  meta: settingsMeta,
              }
            : null,
        tables,
        wallpapers,
    };
}

export async function applyMergedStateToLocal(
    merged: SyncStatePayload,
    pulledWallpaperBlobs: Map<string, WallpaperBlobPayload>,
    shouldAbort?: () => Promise<boolean>
): Promise<void> {
    let applied = false;
    await runWithSyncSuppressed(async () => {
        if (await shouldAbort?.()) return;
        const existingSyncRecords = await db.syncRecords.toArray();
        const existingLocalKeyBySyncId = new Map<string, string>();
        for (const meta of existingSyncRecords) {
            existingLocalKeyBySyncId.set(`${meta.table}:${meta.syncId}`, meta.localKey);
        }

        const existingWallpapers = await db.wallpapers.toArray();
        const existingWallpaperMap = new Map(existingWallpapers.map((w) => [w.id, w]));

        const newSyncRecords: SyncRecordMeta[] = [];
        const resolvedRowsByTable = new Map<StructuredSyncedTableName, Array<Record<string, unknown>>>();

        // First pass: resolve IDs for pomodoroTasks so pomodoroHistory can remap taskId
        const taskLocalIdBySyncId = new Map<string, number>();

        const resolveTable = (tableName: StructuredSyncedTableName) => {
            const records = merged.tables[tableName] ?? [];
            const activeRows: Array<Record<string, unknown>> = [];
            const usedNumericIds = new Set<number>();

            // Reserve local IDs for records already present on this device
            for (const rec of records) {
                if (rec.deletedAt !== null || !rec.data) continue;
                const existingLocalKey = existingLocalKeyBySyncId.get(`${tableName}:${rec.syncId}`);
                if (existingLocalKey !== undefined) {
                    const num = Number(existingLocalKey);
                    if (!Number.isNaN(num)) usedNumericIds.add(num);
                }
            }

            let nextFallbackId =
                Array.from(usedNumericIds).reduce((max, id) => Math.max(max, id), 0) + 1;

            for (const rec of records) {
                const existingLocalKey = existingLocalKeyBySyncId.get(`${tableName}:${rec.syncId}`);

                if (rec.deletedAt !== null || !rec.data) {
                    newSyncRecords.push({
                        table: tableName,
                        localKey: existingLocalKey ?? rec.syncId,
                        syncId: rec.syncId,
                        updatedAt: rec.updatedAt,
                        deletedAt: rec.deletedAt ?? rec.updatedAt,
                    });
                    continue;
                }

                const rowCopy: Record<string, unknown> = { ...rec.data };
                let finalNumericId: number;

                if (existingLocalKey !== undefined && !Number.isNaN(Number(existingLocalKey))) {
                    finalNumericId = Number(existingLocalKey);
                } else {
                    const incomingId = Number(rowCopy.id);
                    if (!Number.isNaN(incomingId) && incomingId > 0 && !usedNumericIds.has(incomingId)) {
                        finalNumericId = incomingId;
                    } else {
                        while (usedNumericIds.has(nextFallbackId)) {
                            nextFallbackId += 1;
                        }
                        finalNumericId = nextFallbackId;
                        nextFallbackId += 1;
                    }
                    usedNumericIds.add(finalNumericId);
                }

                rowCopy.id = finalNumericId;

                if (tableName === 'pomodoroTasks') {
                    taskLocalIdBySyncId.set(rec.syncId, finalNumericId);
                }

                if (tableName === 'pomodoroHistory' && rec.taskSyncId) {
                    const mappedTaskId = taskLocalIdBySyncId.get(rec.taskSyncId);
                    if (mappedTaskId !== undefined) {
                        rowCopy.taskId = mappedTaskId;
                    }
                }

                activeRows.push(rowCopy);
                newSyncRecords.push({
                    table: tableName,
                    localKey: String(finalNumericId),
                    syncId: rec.syncId,
                    updatedAt: rec.updatedAt,
                    deletedAt: null,
                });
            }

            resolvedRowsByTable.set(tableName, activeRows);
        };

        // Ensure pomodoroTasks resolves before pomodoroHistory
        resolveTable('pomodoroTasks');
        for (const tableName of STRUCTURED_SYNCED_TABLES) {
            if (tableName !== 'pomodoroTasks') {
                resolveTable(tableName);
            }
        }

        // Resolve wallpapers
        const activeWallpapers: Wallpaper[] = [];
        for (const wpMeta of merged.wallpapers ?? []) {
            if (wpMeta.deletedAt !== null) {
                newSyncRecords.push({
                    table: 'wallpapers',
                    localKey: wpMeta.syncId,
                    syncId: wpMeta.syncId,
                    updatedAt: wpMeta.updatedAt,
                    deletedAt: wpMeta.deletedAt,
                });
                continue;
            }

            const pulledBlob = pulledWallpaperBlobs.get(wpMeta.syncId);
            const existingWp = existingWallpaperMap.get(wpMeta.syncId);
            const variants = pulledBlob?.variants ?? existingWp?.variants;

            if (variants && (variants.light || variants.dark)) {
                activeWallpapers.push({
                    id: wpMeta.syncId,
                    name: wpMeta.name,
                    ...(wpMeta.description !== undefined ? { description: wpMeta.description } : {}),
                    ...(wpMeta.variantNames !== undefined ? { variantNames: wpMeta.variantNames } : {}),
                    variants,
                });

                newSyncRecords.push({
                    table: 'wallpapers',
                    localKey: wpMeta.syncId,
                    syncId: wpMeta.syncId,
                    updatedAt: wpMeta.updatedAt,
                    deletedAt: null,
                });
            }
        }

        const tablesForTx = [
            ...SYNCED_TABLES.map((name) => db.table(name)),
            db.syncRecords,
        ];

        if (await shouldAbort?.()) return;

        await db.transaction('rw', tablesForTx, async () => {
            for (const tableName of STRUCTURED_SYNCED_TABLES) {
                const table = db.table(tableName);
                await table.clear();
                const rows = resolvedRowsByTable.get(tableName) ?? [];
                if (rows.length > 0) {
                    await table.bulkPut(rows);
                }
            }

            await db.wallpapers.clear();
            if (activeWallpapers.length > 0) {
                await db.wallpapers.bulkPut(activeWallpapers);
            }

            await db.syncRecords.clear();
            if (newSyncRecords.length > 0) {
                await db.syncRecords.bulkPut(newSyncRecords);
            }
        });

        if (await shouldAbort?.()) {
            await db.transaction('rw', tablesForTx, async () => {
                await Promise.all(tablesForTx.map((t) => t.clear()));
            });
            return;
        }

        // Update settings in storage.local
        if (merged.settings) {
            const nextSettings = { ...merged.settings.values } as Settings;
            // Guard against referencing a custom wallpaper that was deleted or unavailable
            const wpId = nextSettings.wallpaper;
            if (
                wpId &&
                wpId !== 'default' &&
                !wpId.startsWith('solid-') &&
                !activeWallpapers.some((w) => w.id === wpId)
            ) {
                nextSettings.wallpaper = 'default';
            }

            if (await shouldAbort?.()) {
                await db.transaction('rw', tablesForTx, async () => {
                    await Promise.all(tablesForTx.map((t) => t.clear()));
                });
                return;
            }

            await browser.storage.local.set({
                [STORAGE_KEYS.settings]: nextSettings,
                [SYNC_STORAGE_KEYS.settingsMeta]: merged.settings.meta,
            });

            if (await shouldAbort?.()) {
                await Promise.all([
                    browser.storage.local.remove([
                        STORAGE_KEYS.settings,
                        SYNC_STORAGE_KEYS.settingsMeta,
                    ]),
                    db.transaction('rw', tablesForTx, async () => {
                        await Promise.all(tablesForTx.map((t) => t.clear()));
                    }),
                ]);
                return;
            }
        }

        applied = true;
    });

    if (applied) {
        broadcastSyncDataApplied();
    }
}
