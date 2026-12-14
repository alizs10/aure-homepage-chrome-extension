import browser from "webextension-polyfill";
import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useSettingsStore } from "./stores";
import { useMoodTracker } from "./components/widgets/mood-tracker/hooks/useMoodTracker";
import { useCalendar } from "./components/widgets/calendar/hooks/useCalendar";
import { usePetHouse } from "./components/widgets/pet-house/hooks/usePetHouse";
import { useNotesAndChecklists } from "./components/widgets/notes-and-checklists/hooks/useNotesAndChecklists";
import { useFavorites, useFolders, useRoutines } from "@/features/bookmarks";
import { useWallpaperStore } from "@/features/wallpapers";
import { blurOptions, saturationOptions } from "@/types";
import { useTheme } from "./hooks/useTheme";
import {
    DEFAULT_GLASS_BG_HEX,
    DEFAULT_GLASS_BG_OPACITY,
    hexToRgba,
    resolveSurfaceBgHex,
} from "./lib/surface-style";
import { usePomodoro } from "./components/widgets/pomodoro/hooks/usePomodoro";
import { runMigrations } from "./lib/migrations";
import { useCounters } from "./components/widgets/counters/hooks/useCounters";
import { useProgresses } from "./components/widgets/progresses/hooks/useProgresses";
import { db } from "./lib/db";
import { ensureSyncMetadataForExistingRows } from "./lib/sync/tracker";
import { subscribeToSyncUpdates } from "./lib/sync/reload";
import Background from "./components/common/Background";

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
    const fetchWallpapers = useWallpaperStore((s) => s.fetchWallpapers);
    const wallpapersInitialized = useWallpaperStore((s) => s.initialized);

    const isLoading = loading || !wallpapersInitialized || isFavoritesLoading || isFoldersLoading || isRoutinesLoading || isMoodsLoading || isCalendarLoading || isPetHouseLoading || isNotesLoading || isPomodoroLoading || isCountersLoading || isProgressesLoading;
    const location = useLocation();

    useEffect(() => {
        load();
        fetchWallpapers();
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
    }, [load, fetchWallpapers, initNotes, initMoods, initCalendar, initPetHouse, initFavorites, initFolders, initRoutines, initPomodoro, initCounters, initProgresses]);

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
    const { isDark } = useTheme();
    const previewAccent = useSettingsStore((s) => s.preview?.accent);
    const previewBlur = useSettingsStore((s) => s.preview?.blur);
    const previewSaturation = useSettingsStore((s) => s.preview?.saturation);
    const previewUiStyle = useSettingsStore((s) => s.preview?.ui_style);
    const previewGlassBgColor = useSettingsStore((s) => s.preview?.glass_bg_color);
    const previewGlassBgOpacity = useSettingsStore((s) => s.preview?.glass_bg_opacity);
    const previewSolidBgColor = useSettingsStore((s) => s.preview?.solid_bg_color);

    useEffect(() => {
        const root = document.documentElement;
        const rootStyle = root.style;

        const activeAccent = previewAccent ?? settings?.accent;
        if (activeAccent) {
            // 1. Apply Accent via data attribute (CSS handles the variable mapping)
            root.setAttribute('data-accent', activeAccent);
        }

        // 2. Apply UI Style (glass | solid)
        const activeUiStyle = previewUiStyle ?? settings?.ui_style ?? "glass";
        root.setAttribute("data-style", activeUiStyle);

        if (activeUiStyle === "solid") {
            rootStyle.removeProperty("--glass-blur");
            rootStyle.removeProperty("--glass-blur-sm");
            rootStyle.removeProperty("--glass-saturation");

            const activeSolidBg = resolveSurfaceBgHex(
                previewSolidBgColor ?? settings?.solid_bg_color,
                isDark ? "dark" : "light"
            );
            if (activeSolidBg) {
                const smMix = isDark
                    ? `color-mix(in srgb, ${activeSolidBg} 92%, white)`
                    : `color-mix(in srgb, ${activeSolidBg} 92%, black)`;
                const popMix = isDark
                    ? `color-mix(in srgb, ${activeSolidBg} 95%, white)`
                    : `color-mix(in srgb, ${activeSolidBg} 94%, white)`;
                rootStyle.setProperty("--glass-background", activeSolidBg);
                rootStyle.setProperty("--glass-background-sm", smMix);
                rootStyle.setProperty("--card", activeSolidBg);
                rootStyle.setProperty("--popover", popMix);
            } else {
                rootStyle.removeProperty("--glass-background");
                rootStyle.removeProperty("--glass-background-sm");
                rootStyle.removeProperty("--card");
                rootStyle.removeProperty("--popover");
            }
            return;
        }

        rootStyle.removeProperty("--card");
        rootStyle.removeProperty("--popover");

        // 3. Apply Blur
        const activeBlur = previewBlur ?? settings?.blur;
        if (activeBlur) {
            const blur = blurOptions.find(option => option.key === activeBlur);
            if (blur) {
                rootStyle.setProperty("--glass-blur", blur.value);
                rootStyle.setProperty("--glass-blur-sm", blur.value);
            }
        }

        // 4. Apply Saturation
        const activeSaturation = previewSaturation ?? settings?.saturation ?? "default";
        const saturation = saturationOptions.find(option => option.key === activeSaturation);
        if (saturation) {
            rootStyle.setProperty("--glass-saturation", saturation.value);
        }

        // 5. Apply Glass Background Color & Opacity
        const activeGlassBgColor = resolveSurfaceBgHex(
            previewGlassBgColor ?? settings?.glass_bg_color,
            isDark ? "dark" : "light"
        );
        const activeGlassBgOpacity = previewGlassBgOpacity ?? settings?.glass_bg_opacity;
        if (activeGlassBgColor || activeGlassBgOpacity !== undefined) {
            const hex = activeGlassBgColor ?? DEFAULT_GLASS_BG_HEX;
            const alpha = activeGlassBgOpacity ?? DEFAULT_GLASS_BG_OPACITY;
            rootStyle.setProperty("--glass-background", hexToRgba(hex, alpha));
            rootStyle.setProperty("--glass-background-sm", hexToRgba(hex, Math.min(100, alpha + 2)));
        } else {
            rootStyle.removeProperty("--glass-background");
            rootStyle.removeProperty("--glass-background-sm");
        }
    }, [
        settings,
        isDark,
        previewAccent,
        previewBlur,
        previewSaturation,
        previewUiStyle,
        previewGlassBgColor,
        previewGlassBgOpacity,
        previewSolidBgColor,
    ]);

    // 0. While importing data, keep rendering children without interruptions so overlay is visible
    if (isImporting) {
        return <>{children}</>;
    }

    // 1. Render background immediately while initial data is loading
    if (isLoading) {
        return (
            <div className="relative h-screen max-h-screen w-screen overflow-hidden z-0 flex flex-col">
                <Background />
            </div>
        );
    }

    // 2. Handle fresh users (no settings yet)
    if (!settings) {
        if (location.pathname !== "/wizard") {
            return <Navigate to="/wizard" replace />;
        }
        // Allow the Wizard to render even though migrationsDone is false
        return <>{children}</>;
    }

    // 3. Keep background rendered for existing users until migrations complete
    if (!migrationsDone) {
        return (
            <div className="relative h-screen max-h-screen w-screen overflow-hidden z-0 flex flex-col">
                <Background />
            </div>
        );
    }

    // 4. Handle onboarded users attempting to access the wizard
    if (location.pathname === "/wizard") {
        return <Navigate to="/" replace />;
    }

    // 5. Render the app normally
    return <>{children}</>;
}