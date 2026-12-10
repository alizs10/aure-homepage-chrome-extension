import { create } from "zustand";
import browser from "webextension-polyfill";
import { storage } from "../lib/storage";
import type { Settings } from "../types";
import { STORAGE_KEYS, SYNC_STORAGE_KEYS } from "@/constants/storage_keys";
import { db } from "@/lib/db";
import { isSyncApplying, triggerDebouncedSyncNotification } from "@/lib/sync/tracker";
import { deletePassphraseKey } from "@/lib/sync/keystore";

// 🌟 Cross-Tab Sync Setup
const TAB_ID = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).substring(2);

const settingsChannel = typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('settings_sync')
    : null;

type SettingsSyncMessage =
    | { type: 'SETTINGS_UPDATE'; payload: Settings; tabId: string }
    | { type: 'SETTINGS_CLEAR'; tabId: string };

function broadcastSettings(settings: Settings) {
    if (settingsChannel) {
        settingsChannel.postMessage({
            type: 'SETTINGS_UPDATE',
            payload: settings,
            tabId: TAB_ID,
        });
    }
}

function broadcastClear() {
    if (settingsChannel) {
        settingsChannel.postMessage({
            type: 'SETTINGS_CLEAR',
            tabId: TAB_ID,
        });
    }
}

if (settingsChannel) {
    settingsChannel.onmessage = (event: MessageEvent<SettingsSyncMessage>) => {
        if (!event.data || event.data.tabId === TAB_ID) return;

        if (event.data.type === 'SETTINGS_UPDATE') {
            // Update store silently (no storage save, no broadcast)
            useSettingsStore.setState({ settings: event.data.payload, loading: false });
        } else if (event.data.type === 'SETTINGS_CLEAR') {
            useSettingsStore.setState({ settings: null });
        }
    };
}

// 🌟 Fallback listener for changes from browser/chrome storage directly
const storageApi = typeof browser !== 'undefined' && browser.storage ? browser.storage : (typeof chrome !== 'undefined' ? chrome.storage : null);
if (storageApi?.onChanged) {
    storageApi.onChanged.addListener((changes, areaName) => {
        if (areaName === 'local' && changes.settings) {
            const next = changes.settings.newValue as Settings | undefined;
            if (next) {
                const current = useSettingsStore.getState().settings;
                if (JSON.stringify(current) !== JSON.stringify(next)) {
                    useSettingsStore.setState({ settings: next, loading: false });
                }
            } else if (changes.settings.oldValue && !next) {
                useSettingsStore.setState({ settings: null });
            }
        }
    });
}

type SettingsStore = {
    settings: Settings | null;
    preview: Partial<Settings> | null;
    loading: boolean;
    isImporting: boolean;

    setIsImporting: (isImporting: boolean) => void;
    setPreview: (preview: Partial<Settings> | null) => void;
    updatePreview: (updates: Partial<Settings>) => void;
    load: () => Promise<void>;
    save: (settings: Settings) => Promise<void>;
    update: (updates: Partial<Settings>) => Promise<void>;
    clear: () => Promise<void>;
};

export const useSettingsStore = create<SettingsStore>((set, get) => ({
    settings: null,
    preview: null,
    loading: true,
    isImporting: false,

    setIsImporting: (isImporting) => set({ isImporting }),
    setPreview: (preview) => set({ preview }),
    updatePreview: (updates) => set((state) => ({
        preview: { ...(state.preview || {}), ...updates }
    })),

    load: async () => {
        const settings = await storage.get<Settings>("settings");

        set({
            settings,
            loading: false,
        });
    },

    save: async (settings) => {
        await storage.set("settings", settings);

        if (!isSyncApplying()) {
            const now = Date.now();
            const existingMeta = (await storage.get<Record<string, number>>(SYNC_STORAGE_KEYS.settingsMeta)) ?? {};
            const nextMeta: Record<string, number> = { ...existingMeta };
            for (const key of Object.keys(settings)) {
                nextMeta[key] = now;
            }
            await storage.set(SYNC_STORAGE_KEYS.settingsMeta, nextMeta);
            triggerDebouncedSyncNotification();
        }

        set({ settings });
        broadcastSettings(settings);
    },

    update: async (updates) => {
        const current = get().settings;

        if (!current) return;

        const next = {
            ...current,
            ...updates,
        };

        await storage.set("settings", next);

        if (!isSyncApplying()) {
            const now = Date.now();
            const existingMeta = (await storage.get<Record<string, number>>(SYNC_STORAGE_KEYS.settingsMeta)) ?? {};
            const nextMeta: Record<string, number> = { ...existingMeta };
            for (const key of Object.keys(updates)) {
                nextMeta[key] = now;
            }
            await storage.set(SYNC_STORAGE_KEYS.settingsMeta, nextMeta);
            triggerDebouncedSyncNotification();
        }

        set({
            settings: next,
        });
        broadcastSettings(next);
    },

    clear: async () => {
        // 1. Signal any in-flight sync to abort immediately (never block reset on network/sync lock)
        await Promise.all([
            storage.set(SYNC_STORAGE_KEYS.resetEpoch, Date.now()),
            storage.remove(SYNC_STORAGE_KEYS.syncConfig),
            storage.remove(SYNC_STORAGE_KEYS.syncStatus),
        ]);

        // 2. Clear known settings & keystore
        await Promise.all([
            ...Object.values(STORAGE_KEYS).map((key) => storage.remove(key)),
            storage.remove(SYNC_STORAGE_KEYS.settingsMeta),
            deletePassphraseKey().catch(() => {}),
        ]);

        // 3. Abort any active sync & stop background sync alarms
        await browser.runtime.sendMessage({ type: 'SYNC_ABORT' }).catch(() => {});

        // 4. Clear IndexedDB
        await Promise.all(db.tables.map((table) => table.clear()));

        set({ settings: null });
        broadcastClear();
    },
}));