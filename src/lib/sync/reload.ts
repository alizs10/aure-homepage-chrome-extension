import browser from 'webextension-polyfill';
import { useSettingsStore } from '@/stores';
import { useFavoritesStore, useFoldersStore, useRoutinesStore } from '@/features/bookmarks';
import { useWallpaperStore } from '@/features/wallpapers';
import { useCalendarNotesStore } from '@/components/widgets/calendar/store';
import { useCountersStore } from '@/components/widgets/counters/store';
import { useMoodTrackerStore } from '@/components/widgets/mood-tracker/store';
import { useNotesAndChecklistsStore } from '@/components/widgets/notes-and-checklists/store';
import { usePetHouseStore } from '@/components/widgets/pet-house/store';
import { usePomodoroStore } from '@/components/widgets/pomodoro/store';
import { useProgressesStore } from '@/components/widgets/progresses/store';
import { runMigrations } from '@/lib/migrations';

let reloadInFlight: Promise<void> | null = null;

export async function reloadAllStoresAfterSync(): Promise<void> {
    if (reloadInFlight) {
        return reloadInFlight;
    }

    reloadInFlight = (async () => {
        await useSettingsStore.getState().load();
        await runMigrations();

        await Promise.all([
            useWallpaperStore.getState().fetchWallpapers(true),
            useFavoritesStore.getState().initialize(),
            useFoldersStore.getState().initialize(),
            useRoutinesStore.getState().initialize(),
            useCalendarNotesStore.getState().initialize(),
            useCountersStore.getState().initialize(),
            useMoodTrackerStore.getState().initialize(),
            useNotesAndChecklistsStore.getState().initialize(),
            usePetHouseStore.getState().initialize(),
            useProgressesStore.getState().initialize(),
            usePomodoroStore.getState().loadTasks(),
        ]);
    })().finally(() => {
        reloadInFlight = null;
    });

    return reloadInFlight;
}

export function subscribeToSyncUpdates(onApplied?: () => void): () => void {
    if (typeof BroadcastChannel === 'undefined') {
        return () => {};
    }

    const channel = new BroadcastChannel('aure_sync');
    channel.onmessage = (event: MessageEvent<{ type?: string }>) => {
        if (event.data?.type === 'SYNC_DATA_APPLIED') {
            void reloadAllStoresAfterSync().then(() => {
                onApplied?.();
            });
        }
    };

    return () => {
        channel.close();
    };
}

export async function requestBackgroundSyncNow(): Promise<void> {
    try {
        const response = (await browser.runtime.sendMessage({ type: 'SYNC_NOW' })) as
            | { ok?: boolean; error?: string }
            | undefined;
        if (response && response.ok === false) {
            throw new Error(response.error || 'Sync failed.');
        }
    } catch (err) {
        // Fallback if background isn't reachable (e.g. non-extension dev server)
        if (
            err instanceof Error &&
            (err.message.includes('Receiving end does not exist') ||
                err.message.includes('Could not establish connection'))
        ) {
            const { runSyncNow } = await import('./engine');
            await runSyncNow();
            return;
        }
        throw err;
    }
}
