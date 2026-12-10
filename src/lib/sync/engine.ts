import browser from 'webextension-polyfill';
import { SYNC_STORAGE_KEYS } from '@/constants/storage_keys';
import { db } from '@/lib/db';
import {
    decodeBytesToJson,
    decryptBytes,
    encodeJsonToBytes,
    encryptBytes,
    importPassphraseKey,
    isEncryptedEnvelope,
} from './crypto';
import {
    deletePassphraseKey,
    loadPassphraseKey,
    savePassphraseKey,
} from './keystore';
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
let activeSyncAbortController: AbortController | null = null;

export function abortActiveSync(): void {
    activeSyncAbortController?.abort();
}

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

export function createSyncProvider(config: SyncConfig, signal?: AbortSignal): SyncProvider {
    if (config.provider === 'gdrive') {
        if (!config.gdrive?.clientId || !config.gdrive?.accessToken) {
            throw new Error('Google Drive is not connected.');
        }
        return new GoogleDriveSyncProvider(config.gdrive, signal);
    }

    throw new Error('Google Drive sync is not configured.');
}

async function resolveEncryptionKey(config: SyncConfig): Promise<CryptoKey | undefined> {
    if (!config.encryptionEnabled) {
        return undefined;
    }

    const storedKey = await loadPassphraseKey();
    if (storedKey) {
        if (config.encryptionPassphrase !== undefined) {
            const { encryptionPassphrase: _legacy, ...sanitized } = config;
            await saveSyncConfig(sanitized);
        }
        return storedKey;
    }

    // Migrate legacy plaintext passphrase from storage.local into non-extractable IndexedDB CryptoKey
    if (config.encryptionPassphrase) {
        const key = await importPassphraseKey(config.encryptionPassphrase);
        await savePassphraseKey(key);
        const { encryptionPassphrase: _legacy, ...sanitized } = config;
        await saveSyncConfig(sanitized);
        return key;
    }

    return undefined;
}

async function encodeAndMaybeEncrypt(
    value: unknown,
    key?: CryptoKey
): Promise<Uint8Array> {
    const raw = encodeJsonToBytes(value);
    if (key) {
        return encryptBytes(raw, key);
    }
    return raw;
}

async function maybeDecryptAndDecode<T>(
    bytes: Uint8Array,
    key?: CryptoKey,
    fallbackKey?: CryptoKey
): Promise<{ data: T; wasEncrypted: boolean; usedFallback: boolean }> {
    let plain: Uint8Array;
    let usedFallback = false;
    try {
        plain = await decryptBytes(bytes, key);
    } catch (err) {
        if (fallbackKey && fallbackKey !== key) {
            plain = await decryptBytes(bytes, fallbackKey);
            usedFallback = true;
        } else {
            throw err;
        }
    }
    let wasEncrypted: boolean;
    try {
        wasEncrypted = isEncryptedEnvelope(decodeBytesToJson<unknown>(bytes));
    } catch {
        wasEncrypted = false;
    }
    return {
        data: decodeBytesToJson<T>(plain),
        wasEncrypted,
        usedFallback,
    };
}

export async function testSyncProviderConnection(
    config: SyncConfig
): Promise<{ ok: boolean; details?: string }> {
    const provider = createSyncProvider(config);
    return provider.testConnection();
}

export type SyncStrategy = 'merge' | 'use-remote';

interface SyncCryptoContext {
    readKey?: CryptoKey;
    fallbackReadKey?: CryptoKey;
    writeKey?: CryptoKey;
    shouldEncrypt: boolean;
    forceReencrypt?: boolean;
    strategy?: SyncStrategy;
}

async function getResetEpoch(): Promise<number> {
    const res = await browser.storage.local.get(SYNC_STORAGE_KEYS.resetEpoch);
    return (res[SYNC_STORAGE_KEYS.resetEpoch] as number | undefined) ?? 0;
}

async function isSyncAborted(startEpoch: number): Promise<boolean> {
    const [latest, currentEpoch] = await Promise.all([getSyncConfig(), getResetEpoch()]);
    return currentEpoch !== startEpoch || latest.provider !== 'gdrive' || !latest.gdrive?.accessToken;
}

async function executeSyncCycle(
    provider: SyncProvider,
    cryptoCtx: SyncCryptoContext,
    signal?: AbortSignal
): Promise<SyncStatus> {
    const startEpoch = await getResetEpoch();
    if (signal?.aborted || (await isSyncAborted(startEpoch))) {
        return DEFAULT_SYNC_STATUS;
    }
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

        let activeReadKey = cryptoCtx.readKey;

        if (remote) {
            const { data: remoteState, wasEncrypted, usedFallback } =
                await maybeDecryptAndDecode<SyncStatePayload>(
                    remote.bytes,
                    cryptoCtx.readKey,
                    cryptoCtx.fallbackReadKey
                );
            if (usedFallback && cryptoCtx.fallbackReadKey) {
                activeReadKey = cryptoCtx.fallbackReadKey;
            }

            if (cryptoCtx.strategy === 'use-remote') {
                mergedState = remoteState;
                localChanged = true;
                remoteChanged = false;
                pulledCount =
                    Object.values(remoteState.tables).reduce((sum, list) => sum + list.length, 0) +
                    remoteState.wallpapers.length +
                    (remoteState.settings ? 1 : 0);
                wallpapersToPull = remoteState.wallpapers
                    .filter((w) => w.deletedAt === null)
                    .map((w) => w.syncId);
            } else {
                const merged = mergeSyncStates(localState, remoteState);
                mergedState = merged.mergedState;
                localChanged = merged.localChanged;
                remoteChanged = merged.remoteChanged;
                pulledCount = merged.pulledCount;
                pushedCount = merged.pushedCount;
                wallpapersToPull = merged.wallpapersToPull;
                wallpapersToPush = merged.wallpapersToPush;
                wallpapersToDelete = merged.wallpapersToDelete;
            }

            if (wasEncrypted !== cryptoCtx.shouldEncrypt || cryptoCtx.forceReencrypt) {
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
            if (signal?.aborted || (await isSyncAborted(startEpoch))) {
                return DEFAULT_SYNC_STATUS;
            }
            const blobBytes = await provider.pullBlob(wpId);
            if (blobBytes) {
                const { data: decoded } = await maybeDecryptAndDecode<WallpaperBlobPayload>(
                    blobBytes,
                    activeReadKey
                );
                pulledWallpaperBlobs.set(wpId, decoded);
            }
        }

        // Abort before writing if user reset settings or disconnected while sync was in-flight
        if (signal?.aborted || (await isSyncAborted(startEpoch))) {
            return DEFAULT_SYNC_STATUS;
        }

        // 2. Apply merged state locally if anything changed locally
        if (localChanged) {
            await applyMergedStateToLocal(
                mergedState,
                pulledWallpaperBlobs,
                async () => Boolean(signal?.aborted) || (await isSyncAborted(startEpoch))
            );
        }

        if (signal?.aborted || (await isSyncAborted(startEpoch))) {
            return DEFAULT_SYNC_STATUS;
        }

        // 3. Push new/updated wallpaper blobs & delete removed ones
        const writeKey = cryptoCtx.shouldEncrypt ? cryptoCtx.writeKey : undefined;
        for (const wpId of wallpapersToPush) {
            const wp = await db.wallpapers.get(wpId);
            if (wp) {
                const blobPayload: WallpaperBlobPayload = {
                    id: wp.id,
                    variants: wp.variants,
                };
                const bytes = await encodeAndMaybeEncrypt(blobPayload, writeKey);
                await provider.pushBlob(wpId, bytes);
            }
        }

        for (const wpId of wallpapersToDelete) {
            await provider.deleteBlob(wpId);
        }

        // 4. Push merged state if remote needs update
        let newEtag = remote?.etag;
        if (remoteChanged || !remote) {
            const stateBytes = await encodeAndMaybeEncrypt(mergedState, writeKey);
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
        if (signal?.aborted || (await isSyncAborted(startEpoch))) {
            return DEFAULT_SYNC_STATUS;
        }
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

export async function runSyncNow(strategy: SyncStrategy = 'merge'): Promise<SyncStatus> {
    if (activeSyncPromise) {
        return activeSyncPromise;
    }

    const run = (async () => {
        const config = await getSyncConfig();
        if (config.provider !== 'gdrive' || !config.gdrive?.accessToken) {
            throw new Error('Google Drive is not connected.');
        }
        if (config.pendingStrategyChoice) {
            throw new Error('Finish choosing how to sync your existing Google Drive data first.');
        }

        const controller = new AbortController();
        activeSyncAbortController = controller;
        const provider = createSyncProvider(config, controller.signal);
        const key = await resolveEncryptionKey(config);
        const cryptoCtx: SyncCryptoContext = {
            readKey: key,
            writeKey: key,
            shouldEncrypt: Boolean(config.encryptionEnabled && key),
            strategy,
        };

        if (typeof navigator !== 'undefined' && navigator.locks?.request) {
            return navigator.locks.request('aure_sync_lock', () =>
                executeSyncCycle(provider, cryptoCtx, controller.signal)
            );
        }

        return executeSyncCycle(provider, cryptoCtx, controller.signal);
    })();

    activeSyncPromise = run.finally(() => {
        activeSyncPromise = null;
        activeSyncAbortController = null;
    });

    return activeSyncPromise;
}

/**
 * Safely updates encryption settings (enable, change passphrase, or disable).
 * Derives a non-extractable PBKDF2 CryptoKey stored in IndexedDB so the plaintext
 * passphrase is never persisted on disk.
 */
export async function updateSyncEncryption(
    encryptionEnabled: boolean,
    newPassphrase: string,
    strategy: SyncStrategy = 'merge'
): Promise<SyncConfig> {
    const run = async (): Promise<SyncConfig> => {
        const currentConfig = await getSyncConfig();
        const currentKey = await resolveEncryptionKey(currentConfig);
        const nextKey = encryptionEnabled ? await importPassphraseKey(newPassphrase) : undefined;

        const { encryptionPassphrase: _legacy, ...restConfig } = currentConfig;
        const nextConfig: SyncConfig = {
            ...restConfig,
            encryptionEnabled,
        };

        const isGdriveConnected =
            currentConfig.provider === 'gdrive' && Boolean(currentConfig.gdrive?.accessToken);

        if (isGdriveConnected) {
            const hasCurrent = Boolean(currentConfig.encryptionEnabled && currentKey);
            const readKey = hasCurrent ? currentKey : nextKey;
            const fallbackReadKey = hasCurrent ? nextKey : undefined;
            const forceReencrypt =
                strategy === 'merge' &&
                (Boolean(currentConfig.encryptionEnabled) !== encryptionEnabled || encryptionEnabled);
            const provider = createSyncProvider(currentConfig);
            await executeSyncCycle(provider, {
                readKey,
                fallbackReadKey,
                writeKey: nextKey,
                shouldEncrypt: encryptionEnabled,
                forceReencrypt,
                strategy,
            });
        }

        if (encryptionEnabled && nextKey) {
            await savePassphraseKey(nextKey);
        } else {
            await deletePassphraseKey();
        }

        await saveSyncConfig(nextConfig);
        return nextConfig;
    };

    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
        return navigator.locks.request('aure_sync_lock', run);
    }

    return run();
}
