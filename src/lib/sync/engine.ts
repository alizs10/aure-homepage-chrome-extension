import browser from 'webextension-polyfill';
import { SYNC_STORAGE_KEYS } from '@/constants/storage_keys';
import { db } from '@/lib/db';
import {
    decodeBytesToJson,
    decryptBytes,
    encodeJsonToBytes,
    encryptBytes,
    isEncryptedEnvelope,
} from './crypto';
import {
    applyMergedStateToLocal,
    buildLocalSyncState,
    mergeSyncStates,
} from './merge';
import { GoogleDriveSyncProvider } from './providers/gdrive';
import type {
    SyncConfig,
    SyncProvider,
    SyncStatePayload,
    SyncStatus,
    WallpaperBlobPayload,
} from './types';

export const DEFAULT_SYNC_CONFIG: SyncConfig = {
    enabled: false,
    provider: null,
    autoSyncIntervalMinutes: 15,
    encryptionEnabled: false,
};

export const DEFAULT_SYNC_STATUS: SyncStatus = {
    state: 'idle',
    lastSyncedAt: null,
    lastAttemptAt: null,
    lastError: null,
    pendingChanges: false,
};

const syncStatusChannel =
    typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('aure_sync') : null;

let activeSyncPromise: Promise<SyncStatus> | null = null;

export async function getSyncConfig(): Promise<SyncConfig> {
    const res = await browser.storage.local.get(SYNC_STORAGE_KEYS.syncConfig);
    return {
        ...DEFAULT_SYNC_CONFIG,
        ...((res[SYNC_STORAGE_KEYS.syncConfig] as Partial<SyncConfig> | undefined) ?? {}),
    };
}

export async function saveSyncConfig(config: SyncConfig): Promise<void> {
    await browser.storage.local.set({
        [SYNC_STORAGE_KEYS.syncConfig]: config,
    });
    syncStatusChannel?.postMessage({ type: 'SYNC_CONFIG_UPDATED', config });
}

export async function getSyncStatus(): Promise<SyncStatus> {
    const res = await browser.storage.local.get(SYNC_STORAGE_KEYS.syncStatus);
    return {
        ...DEFAULT_SYNC_STATUS,
        ...((res[SYNC_STORAGE_KEYS.syncStatus] as Partial<SyncStatus> | undefined) ?? {}),
    };
}

async function setSyncStatus(status: SyncStatus): Promise<void> {
    await browser.storage.local.set({
        [SYNC_STORAGE_KEYS.syncStatus]: status,
    });
    syncStatusChannel?.postMessage({ type: 'SYNC_STATUS_UPDATED', status });
}

export function createSyncProvider(config: SyncConfig): SyncProvider {
    if (config.provider === 'gdrive') {
        if (!config.gdrive?.clientId || !config.gdrive?.accessToken) {
            throw new Error('Google Drive is not connected.');
        }
        return new GoogleDriveSyncProvider(config.gdrive);
    }

    throw new Error('Google Drive sync is not configured.');
}

async function encodeAndMaybeEncrypt(value: unknown, config: SyncConfig): Promise<Uint8Array> {
    const raw = encodeJsonToBytes(value);
    if (config.encryptionEnabled && config.encryptionPassphrase) {
        return encryptBytes(raw, config.encryptionPassphrase);
    }
    return raw;
}

async function maybeDecryptAndDecode<T>(
    bytes: Uint8Array,
    config: SyncConfig
): Promise<{ data: T; wasEncrypted: boolean }> {
    const plain = await decryptBytes(bytes, config.encryptionPassphrase);
    let wasEncrypted: boolean;
    try {
        wasEncrypted = isEncryptedEnvelope(decodeBytesToJson<unknown>(bytes));
    } catch {
        wasEncrypted = false;
    }
    return {
        data: decodeBytesToJson<T>(plain),
        wasEncrypted,
    };
}

export async function testSyncProviderConnection(
    config: SyncConfig
): Promise<{ ok: boolean; details?: string }> {
    const provider = createSyncProvider(config);
    return provider.testConnection();
}

async function executeSyncCycle(config: SyncConfig, provider: SyncProvider): Promise<SyncStatus> {
    const previousStatus = await getSyncStatus();
    const attemptTime = Date.now();

    await setSyncStatus({
        ...previousStatus,
        state: 'syncing',
        lastAttemptAt: attemptTime,
        lastError: null,
    });

    try {
        const remote = await provider.pullState();
        const localState = await buildLocalSyncState();

        let mergedState: SyncStatePayload;
        let localChanged = false;
        let remoteChanged = false;
        let pulledCount = 0;
        let pushedCount = 0;
        let wallpapersToPull: string[] = [];
        let wallpapersToPush: string[] = [];
        let wallpapersToDelete: string[] = [];

        if (remote) {
            const { data: remoteState, wasEncrypted } = await maybeDecryptAndDecode<SyncStatePayload>(
                remote.bytes,
                config
            );
            const merged = mergeSyncStates(localState, remoteState);
            mergedState = merged.mergedState;
            localChanged = merged.localChanged;
            remoteChanged = merged.remoteChanged;
            pulledCount = merged.pulledCount;
            pushedCount = merged.pushedCount;
            wallpapersToPull = merged.wallpapersToPull;
            wallpapersToPush = merged.wallpapersToPush;
            wallpapersToDelete = merged.wallpapersToDelete;

            const shouldEncrypt = Boolean(config.encryptionEnabled && config.encryptionPassphrase);
            if (wasEncrypted !== shouldEncrypt) {
                remoteChanged = true;
                const activeWpIds = mergedState.wallpapers
                    .filter((w) => w.deletedAt === null)
                    .map((w) => w.syncId);
                wallpapersToPush = Array.from(new Set([...wallpapersToPush, ...activeWpIds]));
            }
        } else {
            // First push from this device to an empty remote
            mergedState = localState;
            remoteChanged = true;
            pushedCount =
                Object.values(localState.tables).reduce((sum, list) => sum + list.length, 0) +
                localState.wallpapers.length +
                (localState.settings ? 1 : 0);
            wallpapersToPush = localState.wallpapers
                .filter((w) => w.deletedAt === null)
                .map((w) => w.syncId);
        }

        // 1. Pull missing/updated wallpaper blobs before updating local DB
        const pulledWallpaperBlobs = new Map<string, WallpaperBlobPayload>();
        for (const wpId of wallpapersToPull) {
            const blobBytes = await provider.pullBlob(wpId);
            if (blobBytes) {
                const { data: decoded } = await maybeDecryptAndDecode<WallpaperBlobPayload>(
                    blobBytes,
                    config
                );
                pulledWallpaperBlobs.set(wpId, decoded);
            }
        }

        // 2. Apply merged state locally if anything changed locally
        if (localChanged) {
            await applyMergedStateToLocal(mergedState, pulledWallpaperBlobs);
        }

        // 3. Push new/updated wallpaper blobs & delete removed ones
        for (const wpId of wallpapersToPush) {
            const wp = await db.wallpapers.get(wpId);
            if (wp) {
                const blobPayload: WallpaperBlobPayload = {
                    id: wp.id,
                    variants: wp.variants,
                };
                const bytes = await encodeAndMaybeEncrypt(blobPayload, config);
                await provider.pushBlob(wpId, bytes);
            }
        }

        for (const wpId of wallpapersToDelete) {
            await provider.deleteBlob(wpId);
        }

        // 4. Push merged state if remote needs update
        let newEtag = remote?.etag;
        if (remoteChanged || !remote) {
            const stateBytes = await encodeAndMaybeEncrypt(mergedState, config);
            const pushRes = await provider.pushState(stateBytes, remote?.etag);
            newEtag = pushRes.etag ?? newEtag;
        }

        const completedStatus: SyncStatus = {
            state: 'success',
            lastSyncedAt: Date.now(),
            lastAttemptAt: attemptTime,
            lastError: null,
            lastRemoteEtag: newEtag,
            pendingChanges: false,
            lastSummary: {
                pulled: pulledCount,
                pushed: pushedCount,
            },
        };

        await setSyncStatus(completedStatus);
        return completedStatus;
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const failedStatus: SyncStatus = {
            ...previousStatus,
            state: 'error',
            lastAttemptAt: attemptTime,
            lastError: message,
        };
        await setSyncStatus(failedStatus);
        throw err;
    }
}

export async function runSyncNow(): Promise<SyncStatus> {
    if (activeSyncPromise) {
        return activeSyncPromise;
    }

    const run = (async () => {
        const config = await getSyncConfig();
        if (!config.enabled || config.provider !== 'gdrive') {
            throw new Error('Google Drive sync is not enabled.');
        }

        const provider = createSyncProvider(config);

        if (typeof navigator !== 'undefined' && navigator.locks?.request) {
            return navigator.locks.request('aure_sync_lock', () =>
                executeSyncCycle(config, provider)
            );
        }

        return executeSyncCycle(config, provider);
    })();

    activeSyncPromise = run.finally(() => {
        activeSyncPromise = null;
    });

    return activeSyncPromise;
}
