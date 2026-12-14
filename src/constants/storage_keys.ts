export const STORAGE_KEYS = {
    settings: 'settings',
    lastSeenChangelog: 'aure_last_seen_changelog',
}

// Device-local keys stored in browser.storage.local that should NOT be exported/synced across devices
export const SYNC_STORAGE_KEYS = {
    settingsMeta: 'aure_settings_meta',
    deviceId: 'aure_sync_device_id',
    syncConfig: 'aure_sync_config',
    syncStatus: 'aure_sync_status',
    resetEpoch: 'aure_sync_reset_epoch',
} as const;

// LocalStorage keys (session-based, resets on browser restart)
export const LOCAL_STORAGE_KEYS = {
    selectedPage: 'aure_selected_page',
    ipData: 'aure_ip_data',
    theme: 'aure_theme',
    wallpaperBg: 'aure_wallpaper_bg',
    wallpaperBlur: 'aure_wallpaper_blur',
    wallpaperBrightness: 'aure_wallpaper_brightness',
} as const;