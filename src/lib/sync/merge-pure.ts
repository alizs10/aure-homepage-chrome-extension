import type { Settings } from '@/types';
import {
    STRUCTURED_SYNCED_TABLES,
    type StructuredSyncedTableName,
    type SyncStatePayload,
    type SyncedEntityRecord,
    type WallpaperSyncMeta,
} from './types';

export const TOMBSTONE_TTL_MS = 60 * 24 * 60 * 60 * 1000; // 60 days

export interface MergeResult {
    mergedState: SyncStatePayload;
    localChanged: boolean;
    remoteChanged: boolean;
    pulledCount: number;
    pushedCount: number;
    wallpapersToPull: string[];
    wallpapersToPush: string[];
    wallpapersToDelete: string[];
}

function stableJson(value: unknown): string {
    return JSON.stringify(value);
}

function chooseWinner<T extends { syncId: string; updatedAt: number; deletedAt: number | null }>(
    localItem: T | undefined,
    remoteItem: T | undefined,
    localDeviceId: string,
    remoteDeviceId: string
): { winner: T; source: 'local' | 'remote' | 'equal' } {
    if (!localItem && remoteItem) {
        return { winner: remoteItem, source: 'remote' };
    }
    if (localItem && !remoteItem) {
        return { winner: localItem, source: 'local' };
    }
    if (!localItem || !remoteItem) {
        throw new Error('Cannot choose winner when both items are undefined');
    }

    if (remoteItem.updatedAt > localItem.updatedAt) {
        return { winner: remoteItem, source: 'remote' };
    }
    if (localItem.updatedAt > remoteItem.updatedAt) {
        return { winner: localItem, source: 'local' };
    }

    if (stableJson(localItem) === stableJson(remoteItem)) {
        return { winner: localItem, source: 'equal' };
    }

    if (remoteItem.deletedAt !== null && localItem.deletedAt === null) {
        return { winner: remoteItem, source: 'remote' };
    }
    if (localItem.deletedAt !== null && remoteItem.deletedAt === null) {
        return { winner: localItem, source: 'local' };
    }

    return remoteDeviceId > localDeviceId
        ? { winner: remoteItem, source: 'remote' }
        : { winner: localItem, source: 'local' };
}

export function mergeSyncStates(
    local: SyncStatePayload,
    remote: SyncStatePayload,
    currentSchemaVersion: number,
    now: number = Date.now()
): MergeResult {
    if (remote.schemaVersion > currentSchemaVersion) {
        throw new Error(
            `Remote sync data uses schema v${remote.schemaVersion}, which is newer than this extension (v${currentSchemaVersion}). Please update Aure Homepage on this device first.`
        );
    }

    let localChanged = false;
    let remoteChanged = false;
    let pulledCount = 0;
    let pushedCount = 0;

    // 1. Merge settings per key
    let mergedSettings: SyncStatePayload['settings'] = null;
    if (!local.settings && remote.settings) {
        mergedSettings = {
            values: { ...remote.settings.values },
            meta: { ...remote.settings.meta },
        };
        localChanged = true;
        pulledCount += 1;
    } else if (local.settings && !remote.settings) {
        mergedSettings = {
            values: { ...local.settings.values },
            meta: { ...local.settings.meta },
        };
        remoteChanged = true;
        pushedCount += 1;
    } else if (local.settings && remote.settings) {
        const localVals = local.settings.values as Record<string, unknown>;
        const remoteVals = remote.settings.values as Record<string, unknown>;
        const localMeta = local.settings.meta;
        const remoteMeta = remote.settings.meta;

        const allKeys = new Set([...Object.keys(localVals), ...Object.keys(remoteVals)]);
        const mergedVals: Record<string, unknown> = {};
        const mergedMeta: Record<string, number> = {};

        for (const key of allKeys) {
            const hasLocal = key in localVals;
            const hasRemote = key in remoteVals;
            const lTime = localMeta[key] ?? 0;
            const rTime = remoteMeta[key] ?? 0;

            if (hasLocal && !hasRemote) {
                mergedVals[key] = localVals[key];
                mergedMeta[key] = lTime;
                remoteChanged = true;
            } else if (!hasLocal && hasRemote) {
                mergedVals[key] = remoteVals[key];
                mergedMeta[key] = rTime;
                localChanged = true;
            } else if (rTime > lTime) {
                mergedVals[key] = remoteVals[key];
                mergedMeta[key] = rTime;
                if (stableJson(localVals[key]) !== stableJson(remoteVals[key])) {
                    localChanged = true;
                    pulledCount += 1;
                }
            } else if (lTime > rTime) {
                mergedVals[key] = localVals[key];
                mergedMeta[key] = lTime;
                if (stableJson(localVals[key]) !== stableJson(remoteVals[key])) {
                    remoteChanged = true;
                    pushedCount += 1;
                }
            } else {
                const pickRemote =
                    stableJson(localVals[key]) !== stableJson(remoteVals[key]) &&
                    remote.deviceId > local.deviceId;
                mergedVals[key] = pickRemote ? remoteVals[key] : localVals[key];
                mergedMeta[key] = lTime;
                if (pickRemote) {
                    localChanged = true;
                    pulledCount += 1;
                }
            }
        }

        mergedSettings = {
            values: mergedVals as Partial<Settings>,
            meta: mergedMeta,
        };
    }

    // 2. Merge structured tables
    const mergedTables = {} as Record<StructuredSyncedTableName, SyncedEntityRecord[]>;

    for (const tableName of STRUCTURED_SYNCED_TABLES) {
        const localList = local.tables[tableName] ?? [];
        const remoteList = remote.tables[tableName] ?? [];

        const localMap = new Map(localList.map((item) => [item.syncId, item]));
        const remoteMap = new Map(remoteList.map((item) => [item.syncId, item]));
        const allSyncIds = new Set([...localMap.keys(), ...remoteMap.keys()]);

        const mergedList: SyncedEntityRecord[] = [];
        for (const syncId of allSyncIds) {
            const l = localMap.get(syncId);
            const r = remoteMap.get(syncId);
            const { winner, source } = chooseWinner(l, r, local.deviceId, remote.deviceId);

            if (winner.deletedAt !== null && now - winner.deletedAt > TOMBSTONE_TTL_MS) {
                if (l) localChanged = true;
                if (r) remoteChanged = true;
                continue;
            }

            if (source === 'remote') {
                localChanged = true;
                pulledCount += 1;
            } else if (source === 'local') {
                remoteChanged = true;
                pushedCount += 1;
            }

            mergedList.push(winner);
        }

        mergedTables[tableName] = mergedList;
    }

    // 3. Merge wallpaper metadata & compute blob transfer plan
    const localWpMap = new Map((local.wallpapers ?? []).map((w) => [w.syncId, w]));
    const remoteWpMap = new Map((remote.wallpapers ?? []).map((w) => [w.syncId, w]));
    const allWpIds = new Set([...localWpMap.keys(), ...remoteWpMap.keys()]);

    const mergedWallpapers: WallpaperSyncMeta[] = [];
    const wallpapersToPull: string[] = [];
    const wallpapersToPush: string[] = [];
    const wallpapersToDelete: string[] = [];

    for (const syncId of allWpIds) {
        const l = localWpMap.get(syncId);
        const r = remoteWpMap.get(syncId);
        const { winner, source } = chooseWinner(l, r, local.deviceId, remote.deviceId);

        if (winner.deletedAt !== null && now - winner.deletedAt > TOMBSTONE_TTL_MS) {
            if (l) localChanged = true;
            if (r) remoteChanged = true;
            continue;
        }

        if (winner.deletedAt !== null) {
            if (r && r.deletedAt === null) {
                wallpapersToDelete.push(syncId);
            }
            if (source === 'remote') {
                localChanged = true;
                pulledCount += 1;
            } else if (source === 'local') {
                remoteChanged = true;
                pushedCount += 1;
            }
            mergedWallpapers.push(winner);
            continue;
        }

        if (source === 'remote') {
            localChanged = true;
            pulledCount += 1;
            const hashesMatch =
                l &&
                l.deletedAt === null &&
                l.lightHash === r?.lightHash &&
                l.darkHash === r?.darkHash;
            if (!hashesMatch) {
                wallpapersToPull.push(syncId);
            }
        } else if (source === 'local') {
            remoteChanged = true;
            pushedCount += 1;
            const hashesMatch =
                r &&
                r.deletedAt === null &&
                r.lightHash === l?.lightHash &&
                r.darkHash === l?.darkHash;
            if (!hashesMatch) {
                wallpapersToPush.push(syncId);
            }
        }

        mergedWallpapers.push(winner);
    }

    return {
        mergedState: {
            formatVersion: 1,
            schemaVersion: Math.max(local.schemaVersion, remote.schemaVersion),
            exportedAt: now,
            deviceId: local.deviceId,
            settings: mergedSettings,
            tables: mergedTables,
            wallpapers: mergedWallpapers,
        },
        localChanged,
        remoteChanged,
        pulledCount,
        pushedCount,
        wallpapersToPull,
        wallpapersToPush,
        wallpapersToDelete,
    };
}
