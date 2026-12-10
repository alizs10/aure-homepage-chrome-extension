import browser from 'webextension-polyfill';
import { requestHostPermissions } from '@/lib/browser/permissions';
import { getSyncConfig, saveSyncConfig } from './engine';
import {
    authorizeGoogleDrive,
    GDRIVE_HOST_ORIGINS,
    getDefaultGoogleClientId,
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
