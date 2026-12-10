import browser from 'webextension-polyfill';
import { requestHostPermissions } from '@/lib/browser/permissions';
import {
    decodeBytesToJson,
    decryptBytes,
    importPassphraseKey,
    isEncryptedEnvelope,
} from './crypto';
import {
    createSyncProvider,
    getSyncConfig,
    runSyncNow,
    saveSyncConfig,
    type SyncStrategy,
} from './engine';
import { loadPassphraseKey, savePassphraseKey } from './keystore';
import {
    authorizeGoogleDrive,
    GDRIVE_HOST_ORIGINS,
    getDefaultGoogleClientId,
    GoogleDriveSyncProvider,
} from './providers/gdrive';
import { reloadAllStoresAfterSync, requestBackgroundSyncNow } from './reload';
import type { SyncConfig } from './types';

export async function reconfigureSyncAlarm(): Promise<void> {
    await browser.runtime.sendMessage({ type: 'SYNC_CONFIGURE_ALARM' }).catch(() => {});
}

export async function connectGoogleDriveAndSync(customClientId?: string): Promise<SyncConfig> {
    const clientId = (customClientId ?? getDefaultGoogleClientId()).trim();
    if (!clientId) {
        throw new Error('Google OAuth Client ID is not configured.');
    }

    const granted = await requestHostPermissions(GDRIVE_HOST_ORIGINS);
    if (!granted) {
        throw new Error('Google Drive permissions are required to continue.');
    }

    const gdriveConfig = await authorizeGoogleDrive(clientId, true);
    const current = await getSyncConfig();
    const nextConfig: SyncConfig = {
        ...current,
        enabled: true,
        provider: 'gdrive',
        gdrive: gdriveConfig,
    };

    await saveSyncConfig(nextConfig);
    await reconfigureSyncAlarm();
    await requestBackgroundSyncNow();
    await reloadAllStoresAfterSync();
    return nextConfig;
}

export async function connectGoogleDriveCheckingRemote(
    customClientId?: string
): Promise<{ hasRemoteData: boolean; needsUnlock: boolean; config: SyncConfig }> {
    const clientId = (customClientId ?? getDefaultGoogleClientId()).trim();
    if (!clientId) {
        throw new Error('Google OAuth Client ID is not configured.');
    }

    const granted = await requestHostPermissions(GDRIVE_HOST_ORIGINS);
    if (!granted) {
        throw new Error('Google Drive permissions are required to continue.');
    }

    const gdriveConfig = await authorizeGoogleDrive(clientId, true);
    const provider = new GoogleDriveSyncProvider(gdriveConfig);
    const remote = await provider.pullState();

    const current = await getSyncConfig();
    if (remote) {
        let isRemoteEncrypted = false;
        try {
            isRemoteEncrypted = isEncryptedEnvelope(decodeBytesToJson<unknown>(remote.bytes));
        } catch {
            isRemoteEncrypted = false;
        }

        let needsUnlock = isRemoteEncrypted;
        if (isRemoteEncrypted && current.encryptionEnabled) {
            const existingKey = await loadPassphraseKey();
            if (existingKey) {
                try {
                    await decryptBytes(remote.bytes, existingKey);
                    needsUnlock = false;
                } catch {
                    needsUnlock = true;
                }
            }
        }

        const pausedConfig: SyncConfig = {
            ...current,
            enabled: false,
            provider: 'gdrive',
            gdrive: gdriveConfig,
            pendingStrategyChoice: true,
            pendingNeedsUnlock: needsUnlock,
        };
        await saveSyncConfig(pausedConfig);
        return { hasRemoteData: true, needsUnlock, config: pausedConfig };
    }

    const nextConfig: SyncConfig = {
        ...current,
        enabled: true,
        provider: 'gdrive',
        gdrive: gdriveConfig,
        pendingStrategyChoice: false,
        pendingNeedsUnlock: false,
    };
    await saveSyncConfig(nextConfig);
    await reconfigureSyncAlarm();
    await requestBackgroundSyncNow();
    await reloadAllStoresAfterSync();
    return { hasRemoteData: false, needsUnlock: false, config: nextConfig };
}

export async function verifyAndSaveSyncPassphrase(passphrase: string): Promise<SyncConfig> {
    const current = await getSyncConfig();
    const provider = createSyncProvider(current);
    const key = await importPassphraseKey(passphrase);

    const remote = await provider.pullState();
    if (remote) {
        await decryptBytes(remote.bytes, key);
    }

    await savePassphraseKey(key);
    const { encryptionPassphrase: _legacy, ...rest } = current;
    const nextConfig: SyncConfig = {
        ...rest,
        encryptionEnabled: true,
        pendingNeedsUnlock: false,
    };
    await saveSyncConfig(nextConfig);
    return nextConfig;
}

export async function applyInitialSyncStrategy(strategy: SyncStrategy): Promise<SyncConfig> {
    const current = await getSyncConfig();
    const nextConfig: SyncConfig = {
        ...current,
        enabled: true,
        pendingStrategyChoice: false,
        pendingNeedsUnlock: false,
    };
    await saveSyncConfig(nextConfig);
    await reconfigureSyncAlarm();
    await runSyncNow(strategy);
    await reloadAllStoresAfterSync();
    return nextConfig;
}
