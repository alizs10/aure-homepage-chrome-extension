import type Dexie from 'dexie';
import type { Table } from 'dexie';
import browser from 'webextension-polyfill';
import { SYNC_STORAGE_KEYS } from '@/constants/storage_keys';
import {
    SYNCED_TABLES,
    type SyncConfig,
    type SyncRecordMeta,
    type SyncStatus,
    type SyncedTableName,
} from './types';

let syncApplyingDepth = 0;
let hooksRegistered = false;
let metaWriteQueue: Promise<void> = Promise.resolve();
let notifyScheduled = false;

export function isSyncApplying(): boolean {
    return syncApplyingDepth > 0;
}

export async function runWithSyncSuppressed<T>(fn: () => Promise<T>): Promise<T> {
    syncApplyingDepth += 1;
    try {
        return await fn();
    } finally {
        syncApplyingDepth -= 1;
    }
}

function generateSyncId(table: SyncedTableName, localKey: string): string {
    // Wallpapers already use UUID (or built-in string ID) as their primary key
    if (table === 'wallpapers') {
        return localKey;
    }
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

async function notifyLocalDataChanged() {
    if (notifyScheduled) return;
    notifyScheduled = true;

    setTimeout(async () => {
        notifyScheduled = false;
        try {
            const stored = await browser.storage.local.get([
                SYNC_STORAGE_KEYS.syncConfig,
                SYNC_STORAGE_KEYS.syncStatus,
            ]);
            const config = stored[SYNC_STORAGE_KEYS.syncConfig] as SyncConfig | undefined;
            if (!config?.enabled || !config.provider) return;

            const currentStatus = (stored[SYNC_STORAGE_KEYS.syncStatus] as SyncStatus | undefined) ?? {
                state: 'idle',
                lastSyncedAt: null,
                lastAttemptAt: null,
                lastError: null,
                pendingChanges: false,
            };

            if (!currentStatus.pendingChanges) {
                await browser.storage.local.set({
                    [SYNC_STORAGE_KEYS.syncStatus]: {
                        ...currentStatus,
                        pendingChanges: true,
                    },
                });
            }

            if (config.autoSyncIntervalMinutes > 0) {
                await browser.runtime.sendMessage({ type: 'SYNC_SCHEDULE_DEBOUNCED' }).catch(() => {});
            }
        } catch {
            // Ignore when running outside extension context (e.g., vite preview)
        }
    }, 150);
}

export function triggerDebouncedSyncNotification() {
    if (!isSyncApplying()) {
        void notifyLocalDataChanged();
    }
}

function enqueueSyncMetaOp(
    db: Dexie & { syncRecords: Table<SyncRecordMeta, [string, string]> },
    op: {
        type: 'upsert' | 'delete';
        table: SyncedTableName;
        localKey: string;
        timestamp: number;
    }
) {
    metaWriteQueue = metaWriteQueue
        .then(async () => {
            const existing = await db.syncRecords.get([op.table, op.localKey]);

            if (op.type === 'upsert') {
                await db.syncRecords.put({
                    table: op.table,
                    localKey: op.localKey,
                    syncId: existing?.syncId ?? generateSyncId(op.table, op.localKey),
                    updatedAt: op.timestamp,
                    deletedAt: null,
                });
            } else {
                // Record a tombstone so deletions propagate to other devices
                await db.syncRecords.put({
                    table: op.table,
                    localKey: op.localKey,
                    syncId: existing?.syncId ?? generateSyncId(op.table, op.localKey),
                    updatedAt: op.timestamp,
                    deletedAt: op.timestamp,
                });
            }
        })
        .catch((err) => {
            console.warn('[SyncTracker] Failed to update sync metadata:', err);
        });

    void notifyLocalDataChanged();
}

export async function flushSyncTracker(): Promise<void> {
    await metaWriteQueue;
}

export function registerSyncHooks(
    db: Dexie & { syncRecords: Table<SyncRecordMeta, [string, string]> }
) {
    if (hooksRegistered) return;
    hooksRegistered = true;

    for (const tableName of SYNCED_TABLES) {
        const table = db.table(tableName);

        table.hook('creating', function () {
            if (isSyncApplying()) return;

            this.onsuccess = function (resultingKey) {
                if (isSyncApplying() || resultingKey === undefined || resultingKey === null) return;
                enqueueSyncMetaOp(db, {
                    type: 'upsert',
                    table: tableName,
                    localKey: String(resultingKey),
                    timestamp: Date.now(),
                });
            };
        });

        table.hook('updating', function (_modifications, primKey) {
            if (isSyncApplying()) return;

            this.onsuccess = function () {
                if (isSyncApplying() || primKey === undefined || primKey === null) return;
                enqueueSyncMetaOp(db, {
                    type: 'upsert',
                    table: tableName,
                    localKey: String(primKey),
                    timestamp: Date.now(),
                });
            };
        });

        table.hook('deleting', function (primKey) {
            if (isSyncApplying()) return;

            this.onsuccess = function () {
                if (isSyncApplying() || primKey === undefined || primKey === null) return;
                enqueueSyncMetaOp(db, {
                    type: 'delete',
                    table: tableName,
                    localKey: String(primKey),
                    timestamp: Date.now(),
                });
            };
        });
    }
}

/**
 * Ensures every existing row across all synced tables has an entry in `syncRecords`.
 * Safe to call repeatedly; only inserts missing metadata rows.
 */
export async function ensureSyncMetadataForExistingRows(
    db: Dexie & { syncRecords: Table<SyncRecordMeta, [string, string]> }
): Promise<void> {
    await flushSyncTracker();

    const existingMetas = await db.syncRecords.toArray();
    const metaByKey = new Map<string, SyncRecordMeta>();
    for (const meta of existingMetas) {
        metaByKey.set(`${meta.table}:${meta.localKey}`, meta);
    }

    const toInsert: SyncRecordMeta[] = [];
    const now = Date.now();

    for (const tableName of SYNCED_TABLES) {
        const rows = await db.table(tableName).toArray();
        for (const row of rows as Array<Record<string, unknown>>) {
            const rawId = row.id;
            if (rawId === undefined || rawId === null) continue;
            const localKey = String(rawId);
            const mapKey = `${tableName}:${localKey}`;

            if (!metaByKey.has(mapKey)) {
                const inferredUpdatedAt =
                    typeof row.updatedAt === 'number'
                        ? row.updatedAt
                        : typeof row.completedAt === 'number'
                            ? row.completedAt
                            : typeof row.createdAt === 'number'
                                ? row.createdAt
                                : now;

                toInsert.push({
                    table: tableName,
                    localKey,
                    syncId: generateSyncId(tableName, localKey),
                    updatedAt: inferredUpdatedAt,
                    deletedAt: null,
                });
            }
        }
    }

    if (toInsert.length > 0) {
        await db.syncRecords.bulkPut(toInsert);
    }
}

/**
 * Re-seeds syncRecords cleanly after a full manual backup restore.
 */
export async function rebuildSyncMetadataAfterRestore(
    db: Dexie & { syncRecords: Table<SyncRecordMeta, [string, string]> }
): Promise<void> {
    await flushSyncTracker();
    await db.syncRecords.clear();
    await ensureSyncMetadataForExistingRows(db);
}
