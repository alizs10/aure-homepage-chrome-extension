import { db } from "@/lib/db";
import { storage } from "@/lib/storage";
import { STORAGE_KEYS } from "@/constants/storage_keys";

// ✅ Import types for strict casting during import
import type { Favorite, Folder, Routine } from '@/features/bookmarks';
import type {
    CalendarNote,
    Counter,
    MoodHistory,
    NoteAndChecklist,
    Pet,
    PomodoroHistoryEntry,
    PomodoroTask,
    PomodoroActiveState,
    Progress,
    ProgressLabel,
} from '@/types/entities';
import type { Wallpaper } from '@/types';
import { CURRENT_SCHEMA_VERSION, runMigrations } from "./migrations";
import { useSettingsStore } from "@/stores";
import { rebuildSyncMetadataAfterRestore, runWithSyncSuppressed } from "@/lib/sync/tracker";
import {
    applyMergedStateToLocal,
    buildLocalSyncState,
    mergeSyncStates,
} from "@/lib/sync/merge";
import { sha256Hex } from "@/lib/sync/crypto";
import {
    STRUCTURED_SYNCED_TABLES,
    type StructuredSyncedTableName,
    type SyncRecordMeta,
    type SyncStatePayload,
    type SyncedEntityRecord,
    type WallpaperBlobPayload,
    type WallpaperSyncMeta,
} from "@/lib/sync/types";

// 🔒 IP data (LOCAL_STORAGE_KEYS.ipData) is stored strictly in browser localStorage
// and is NEVER exported or imported during backup/restore.
async function getAllChromeStorageData() {
    const data: Record<string, unknown> = {};
    const keys = Object.values(STORAGE_KEYS);

    for (const key of keys) {
        const value = await storage.get<unknown>(key);
        if (value !== undefined && value !== null) {
            data[key] = value;
        }
    }
    return data;
}

// ✅ Safely wipe IndexedDB data before restoring for a clean import
async function clearAllData() {
    await db.transaction('rw',
        [
            db.wallpapers, db.moods, db.pets, db.calendar,
            db.notes, db.favorites, db.folders, db.routines, db.counters,
            db.pomodoroHistory, db.pomodoroTasks, db.pomodoroActiveState,
            db.progresses, db.progressLabels
        ],
        async () => {
            await db.wallpapers.clear();
            await db.moods.clear();
            await db.pets.clear();
            await db.calendar.clear();
            await db.notes.clear();
            await db.favorites.clear();
            await db.folders.clear();
            await db.routines.clear();
            await db.pomodoroHistory.clear();
            await db.pomodoroTasks.clear();
            await db.pomodoroActiveState.clear();
            await db.counters.clear();
            await db.progresses.clear();
            await db.progressLabels.clear();
        }
    );
}

export async function exportUserData(username?: string) {
    const wallpapers = await db.wallpapers.toArray();
    const moods = await db.moods.toArray();
    const pets = await db.pets.toArray();
    const calendar = await db.calendar.toArray();
    const notes = await db.notes.toArray();
    const favorites = await db.favorites.toArray();
    const folders = await db.folders.toArray();
    const routines = await db.routines.toArray();
    const counters = await db.counters.toArray();
    const progresses = await db.progresses.toArray();
    const progressLabels = await db.progressLabels.toArray();

    const pomodoroHistory = await db.pomodoroHistory.toArray();
    const pomodoroTasks = await db.pomodoroTasks.toArray();
    const pomodoroActiveState = await db.pomodoroActiveState.toArray();
    const syncRecords = await db.syncRecords.toArray();

    const chromeStorage = await getAllChromeStorageData();

    const payload = {
        meta: {
            version: CURRENT_SCHEMA_VERSION,
            exportDate: new Date().toISOString(),
            appName: import.meta.env.VITE_APP_NAME,
            appVersion: import.meta.env.VITE_APP_VERSION,
        },
        indexedDB: {
            wallpapers, moods, pets, calendar, notes, favorites, folders, routines, counters, progresses, progressLabels,
            pomodoroHistory, pomodoroTasks, pomodoroActiveState
        },
        chromeStorage,
        syncRecords,
    };

    const jsonString = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    // ✅ Added local time to the filename (e.g., 2026-10-10_14-30-15)
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-');
    const filename = `${username ? username.toLowerCase().split(" ").join("-") : 'aure-homepage'}-backup-${dateStr}_${timeStr}`;

    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function validateAndParseBackup(text: string) {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        throw new Error("The file is not a valid JSON.");
    }

    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
        throw new Error("Invalid backup format: Root must be a JSON object.");
    }

    const backup = data as Record<string, unknown>;

    if (typeof backup.indexedDB !== 'object' || backup.indexedDB === null || Array.isArray(backup.indexedDB)) {
        throw new Error("Invalid backup format: Missing or malformed 'indexedDB' object.");
    }

    if (typeof backup.chromeStorage !== 'object' || backup.chromeStorage === null || Array.isArray(backup.chromeStorage)) {
        throw new Error("Invalid backup format: Missing or malformed 'chromeStorage' object.");
    }

    const dbData = backup.indexedDB as Record<string, unknown>;
    const storageData = backup.chromeStorage as Record<string, unknown>;

    if (typeof storageData.settings !== 'object' || storageData.settings === null || Array.isArray(storageData.settings)) {
        throw new Error("Invalid backup format: Missing or malformed 'settings' in chromeStorage.");
    }

    const expectedTables = [
        'wallpapers', 'moods', 'pets', 'calendar', 'notes', 'favorites', 'folders', 'routines',
        'pomodoroHistory', 'pomodoroTasks', 'pomodoroActiveState', 'counters', 'progresses', 'progressLabels'
    ];

    for (const table of expectedTables) {
        const tableData = dbData[table];
        if (tableData !== undefined) {
            if (!Array.isArray(tableData)) {
                throw new Error(`Invalid backup format: 'indexedDB.${table}' must be an array.`);
            }
            const hasInvalidItems = tableData.some(
                (item: unknown) => typeof item !== 'object' || item === null || Array.isArray(item)
            );
            if (hasInvalidItems) {
                throw new Error(`Invalid backup format: 'indexedDB.${table}' contains invalid non-object items.`);
            }
        }
    }

    return { backup, dbData, storageData };
}

export async function importUserData(file: File) {
    const text = await file.text();
    const { dbData, storageData } = validateAndParseBackup(text);

    await runWithSyncSuppressed(async () => {
        // ✅ 1. Clean slate: Wipe existing IndexedDB data first
        await clearAllData();

        // ✅ 2. Write new data
        await db.transaction('rw',
            [
                db.wallpapers, db.moods, db.pets, db.calendar,
                db.notes, db.favorites, db.folders, db.routines, db.counters,
                db.pomodoroHistory, db.pomodoroTasks, db.pomodoroActiveState,
                db.progresses, db.progressLabels
            ],
            async () => {
                if (Array.isArray(dbData.wallpapers) && dbData.wallpapers.length)
                    await db.wallpapers.bulkPut(dbData.wallpapers as Wallpaper[]);
                if (Array.isArray(dbData.moods) && dbData.moods.length)
                    await db.moods.bulkPut(dbData.moods as MoodHistory[]);
                if (Array.isArray(dbData.pets) && dbData.pets.length)
                    await db.pets.bulkPut(dbData.pets as Pet[]);
                if (Array.isArray(dbData.calendar) && dbData.calendar.length)
                    await db.calendar.bulkPut(dbData.calendar as CalendarNote[]);
                if (Array.isArray(dbData.notes) && dbData.notes.length)
                    await db.notes.bulkPut(dbData.notes as NoteAndChecklist[]);
                if (Array.isArray(dbData.favorites) && dbData.favorites.length)
                    await db.favorites.bulkPut(dbData.favorites as Favorite[]);
                if (Array.isArray(dbData.folders) && dbData.folders.length)
                    await db.folders.bulkPut(dbData.folders as Folder[]);
                if (Array.isArray(dbData.routines) && dbData.routines.length)
                    await db.routines.bulkPut(dbData.routines as Routine[]);
                if (Array.isArray(dbData.counters) && dbData.counters.length)
                    await db.counters.bulkPut(dbData.counters as Counter[]);
                if (Array.isArray(dbData.pomodoroHistory) && dbData.pomodoroHistory.length)
                    await db.pomodoroHistory.bulkPut(dbData.pomodoroHistory as PomodoroHistoryEntry[]);
                if (Array.isArray(dbData.pomodoroTasks) && dbData.pomodoroTasks.length)
                    await db.pomodoroTasks.bulkPut(dbData.pomodoroTasks as PomodoroTask[]);
                if (Array.isArray(dbData.pomodoroActiveState) && dbData.pomodoroActiveState.length)
                    await db.pomodoroActiveState.bulkPut(dbData.pomodoroActiveState as PomodoroActiveState[]);
                if (Array.isArray(dbData.progresses) && dbData.progresses.length)
                    await db.progresses.bulkPut(dbData.progresses as Progress[]);
                if (Array.isArray(dbData.progressLabels) && dbData.progressLabels.length)
                    await db.progressLabels.bulkPut(dbData.progressLabels as ProgressLabel[]);
            }
        );

        // Remove obsolete storage keys that are not present in the backup (except settings, which is guaranteed present)
        const keysToRemove = Object.values(STORAGE_KEYS).filter(key => key !== STORAGE_KEYS.settings && !(key in storageData));
        if (keysToRemove.length > 0) {
            await Promise.all(keysToRemove.map(key => storage.remove(key)));
        }

        // Overwrite storage keys directly (prevents settings from ever flashing as null)
        for (const [key, value] of Object.entries(storageData)) {
            await storage.set(key, value);
        }
    });

    await rebuildSyncMetadataAfterRestore(db);

    // Reload settings store and execute any pending migrations for the imported data
    await useSettingsStore.getState().load();
    await runMigrations();
}

export async function mergeUserData(file: File): Promise<{ pulled: number }> {
    const text = await file.text();
    const { backup, dbData, storageData } = validateAndParseBackup(text);

    const localState = await buildLocalSyncState();
    const backupMeta = (backup.meta as { version?: number; exportDate?: string } | undefined) ?? {};
    const exportTimestamp = backupMeta.exportDate ? Date.parse(backupMeta.exportDate) || Date.now() : Date.now();
    const syncRecords = Array.isArray(backup.syncRecords) ? (backup.syncRecords as SyncRecordMeta[]) : [];
    const syncMetaMap = new Map<string, SyncRecordMeta>();
    for (const rec of syncRecords) {
        syncMetaMap.set(`${rec.table}:${rec.localKey}`, rec);
    }

    const taskSyncIdMap = new Map<number, string>();
    const rawTasks = (Array.isArray(dbData.pomodoroTasks) ? dbData.pomodoroTasks : []) as Array<Record<string, unknown>>;
    for (const task of rawTasks) {
        const key = String(task.id);
        const meta = syncMetaMap.get(`pomodoroTasks:${key}`);
        taskSyncIdMap.set(Number(task.id), meta?.syncId ?? `backup-pomodoroTasks-${key}`);
    }

    const remoteTables = {} as Record<StructuredSyncedTableName, SyncedEntityRecord[]>;
    for (const tableName of STRUCTURED_SYNCED_TABLES) {
        const rows = (Array.isArray(dbData[tableName]) ? dbData[tableName] : []) as Array<Record<string, unknown>>;
        remoteTables[tableName] = rows.map((row) => {
            const key = String(row.id);
            const meta = syncMetaMap.get(`${tableName}:${key}`);
            const updatedAt =
                meta?.updatedAt ??
                (typeof row.updatedAt === 'number'
                    ? row.updatedAt
                    : typeof row.completedAt === 'number'
                        ? row.completedAt
                        : typeof row.createdAt === 'number'
                            ? row.createdAt
                            : exportTimestamp);

            const entry: SyncedEntityRecord = {
                syncId: meta?.syncId ?? `backup-${tableName}-${key}`,
                updatedAt,
                deletedAt: null,
                data: row,
            };

            if (tableName === 'pomodoroHistory' && typeof row.taskId === 'number') {
                entry.taskSyncId = taskSyncIdMap.get(row.taskId);
            }

            return entry;
        });
    }

    const rawWallpapers = (Array.isArray(dbData.wallpapers) ? dbData.wallpapers : []) as Wallpaper[];
    const wallpaperBlobs = new Map<string, WallpaperBlobPayload>();
    const remoteWallpapers: WallpaperSyncMeta[] = [];

    for (const wp of rawWallpapers) {
        const meta = syncMetaMap.get(`wallpapers:${wp.id}`);
        remoteWallpapers.push({
            syncId: wp.id,
            name: wp.name,
            description: wp.description,
            variantNames: wp.variantNames,
            lightHash: wp.variants.light ? await sha256Hex(wp.variants.light) : undefined,
            darkHash: wp.variants.dark ? await sha256Hex(wp.variants.dark) : undefined,
            updatedAt: meta?.updatedAt ?? exportTimestamp,
            deletedAt: null,
        });
        wallpaperBlobs.set(wp.id, { id: wp.id, variants: wp.variants });
    }

    const remoteSettings = storageData.settings as Record<string, unknown>;
    const remoteSettingsMeta: Record<string, number> = {};
    for (const key of Object.keys(remoteSettings)) {
        remoteSettingsMeta[key] = exportTimestamp;
    }

    const remotePayload: SyncStatePayload = {
        formatVersion: 1,
        schemaVersion: backupMeta.version ?? CURRENT_SCHEMA_VERSION,
        exportedAt: exportTimestamp,
        deviceId: 'json-backup-file',
        settings: {
            values: remoteSettings,
            meta: remoteSettingsMeta,
        },
        tables: remoteTables,
        wallpapers: remoteWallpapers,
    };

    const { mergedState, pulledCount } = mergeSyncStates(localState, remotePayload);
    await applyMergedStateToLocal(mergedState, wallpaperBlobs);
    await useSettingsStore.getState().load();
    await runMigrations();

    return { pulled: pulledCount };
}