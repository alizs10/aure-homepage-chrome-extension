import browser from "webextension-polyfill";
import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useSettingsStore } from "./stores";
import { useMoodTracker } from "./components/widgets/mood-tracker/hooks/useMoodTracker";
import { useCalendar } from "./components/widgets/calendar/hooks/useCalendar";
import { usePetHouse } from "./components/widgets/pet-house/hooks/usePetHouse";
import { useNotesAndChecklists } from "./components/widgets/notes-and-checklists/hooks/useNotesAndChecklists";
import { useFavorites, useFolders, useRoutines } from "@/features/bookmarks";
import { blurOptions } from "@/types";
import { usePomodoro } from "./components/widgets/pomodoro/hooks/usePomodoro";
import { runMigrations } from "./lib/migrations";
import { useCounters } from "./components/widgets/counters/hooks/useCounters";
import { useProgresses } from "./components/widgets/progresses/hooks/useProgresses";
import { db } from "./lib/db";
import { ensureSyncMetadataForExistingRows } from "./lib/sync/tracker";
import { subscribeToSyncUpdates } from "./lib/sync/reload";

type AppLoaderProps = {
    children: React.ReactNode;
};

export default function AppLoader({ children }: AppLoaderProps) {
    const loading = useSettingsStore((s) => s.loading);
    const settings = useSettingsStore((s) => s.settings);
    const isImporting = useSettingsStore((s) => s.isImporting);
    const load = useSettingsStore((s) => s.load);
    const [migrationsDone, setMigrationsDone] = useState(false);

    const { initialize: initMoods, loading: isMoodsLoading } = useMoodTracker();
    const { initialize: initCalendar, loading: isCalendarLoading } = useCalendar();
    const { initialize: initPetHouse, loading: isPetHouseLoading } = usePetHouse();
    const { initialize: initNotes, loading: isNotesLoading } = useNotesAndChecklists();
    const { initialize: initFavorites, loading: isFavoritesLoading } = useFavorites();
    const { initialize: initFolders, loading: isFoldersLoading } = useFolders();
    const { initialize: initRoutines, loading: isRoutinesLoading } = useRoutines();
    const { initialize: initPomodoro, loading: isPomodoroLoading } = usePomodoro();
    const { initialize: initCounters, loading: isCountersLoading } = useCounters();
    const { initialize: initProgresses, loading: isProgressesLoading } = useProgresses();

    const isLoading = loading || isFavoritesLoading || isFoldersLoading || isRoutinesLoading || isMoodsLoading || isCalendarLoading || isPetHouseLoading || isNotesLoading || isPomodoroLoading || isCountersLoading || isProgressesLoading;
    const location = useLocation();

    useEffect(() => {
        load();
        initNotes();
        initMoods();
        initCalendar();
        initPetHouse();
        initFavorites();
        initFolders();
        initRoutines();
        initPomodoro();
        initCounters();
        initProgresses();

        const unsubscribeSync = subscribeToSyncUpdates();
        void ensureSyncMetadataForExistingRows(db).catch(() => {});
        void browser.runtime.sendMessage({ type: 'SYNC_STARTUP_CHECK' }).catch(() => {});

        return () => {
            unsubscribeSync();
        };
    }, [load, initNotes, initMoods, initCalendar, initPetHouse, initFavorites, initFolders, initRoutines, initPomodoro, initCounters, initProgresses]);

    useEffect(() => {
        // If still loading, already done, or no settings (fresh user), do nothing synchronously
        if (loading || migrationsDone || !settings) return;

        // Existing user - run migrations asynchronously. 
        // Calling setState inside .then() is allowed by the React Compiler.
        runMigrations()
            .catch((error) => {
                console.error("Migration error:", error);
            })
            .finally(() => {
                setMigrationsDone(true);
            });
    }, [loading, settings, migrationsDone]);

    // 🌟 Apply global CSS variables as soon as settings are loaded or previewed
    const previewAccent = useSettingsStore((s) => s.preview?.accent);
    const previewBlur = useSettingsStore((s) => s.preview?.blur);

    useEffect(() => {
        const activeAccent = previewAccent ?? settings?.accent;
        if (activeAccent) {
            // 1. Apply Accent via data attribute (CSS handles the variable mapping)
            document.documentElement.setAttribute('data-accent', activeAccent);
        }

        // 2. Apply Blur
        const activeBlur = previewBlur ?? settings?.blur;
        if (activeBlur) {
            const blur = blurOptions.find(option => option.key === activeBlur);
            if (blur) {
                document.documentElement.style.setProperty("--liquid-glass-blur", blur.value);
            }
        }
    }, [settings, previewAccent, previewBlur]);

    // 0. While importing data, keep rendering children without interruptions so overlay is visible
    if (isImporting) {
        return <>{children}</>;
    }

    // 1. Block rendering while initial data is loading
    if (isLoading) {
        return null;
    }

    // 2. Handle fresh users (no settings yet)
    if (!settings) {
        if (location.pathname !== "/wizard") {
            return <Navigate to="/wizard" replace />;
        }
        // Allow the Wizard to render even though migrationsDone is false
        return <>{children}</>;
    }

    // 3. Block rendering for existing users until migrations complete
    if (!migrationsDone) {
        return null;
    }

    // 4. Handle onboarded users attempting to access the wizard
    if (location.pathname === "/wizard") {
        return <Navigate to="/" replace />;
    }

    // 5. Render the app normally
    return <>{children}</>;
}