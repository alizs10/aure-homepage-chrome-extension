import { useEffect } from "react";
import { useSettingsStore } from "@/stores";
import { BUILTIN_WALLPAPERS, useWallpaperStore } from "@/features/wallpapers";
import { LOCAL_STORAGE_KEYS } from "@/constants/storage_keys";
import { useTheme } from "./useTheme";

import lightBackground from "../assets/background/default-light.webp";
import darkBackground from "../assets/background/default-dark.webp";

function getCachedWallpaperBg(): string | undefined {
    try {
        return localStorage.getItem(LOCAL_STORAGE_KEYS.wallpaperBg) ?? undefined;
    } catch {
        return undefined;
    }
}

export function useWallpaperBackground() {
    const { resolvedTheme } = useTheme();
    const settingsLoading = useSettingsStore((s) => s.loading);
    const previewWallpaperId = useSettingsStore((s) => s.preview?.wallpaper);
    const persistedWallpaperId = useSettingsStore((s) => s.settings?.wallpaper);
    const wallpaperId = previewWallpaperId ?? persistedWallpaperId;
    const customWallpapers = useWallpaperStore((s) => s.customWallpapers);
    const wallpapersInitialized = useWallpaperStore((s) => s.initialized);
    const fetchWallpapers = useWallpaperStore((s) => s.fetchWallpapers);

    useEffect(() => {
        fetchWallpapers();
    }, [fetchWallpapers]);

    const builtinWallpaper = (!wallpaperId || wallpaperId === "default")
        ? null
        : BUILTIN_WALLPAPERS.find((w) => w.id === wallpaperId) ?? null;

    const isWaitingForCustomWallpaper = Boolean(
        wallpaperId &&
        wallpaperId !== "default" &&
        !builtinWallpaper &&
        !wallpapersInitialized
    );

    const activeWallpaper = (!wallpaperId || wallpaperId === "default")
        ? null
        : (builtinWallpaper ??
           customWallpapers.find((w) => w.id === wallpaperId) ??
           null);

    const defaultBackground = resolvedTheme === "dark" ? darkBackground : lightBackground;

    const customBackground = activeWallpaper
        ? resolvedTheme === "dark"
            ? activeWallpaper.variants.dark || activeWallpaper.variants.light
            : activeWallpaper.variants.light || activeWallpaper.variants.dark
        : null;

    const resolvedBackground = customBackground || defaultBackground;
    const cachedBackground = getCachedWallpaperBg();

    useEffect(() => {
        if (settingsLoading || isWaitingForCustomWallpaper || previewWallpaperId !== undefined) {
            return;
        }
        try {
            localStorage.setItem(LOCAL_STORAGE_KEYS.wallpaperBg, resolvedBackground);
        } catch {
            // Ignore quota/storage errors (e.g. large custom data URLs)
        }
    }, [settingsLoading, isWaitingForCustomWallpaper, previewWallpaperId, resolvedBackground]);

    const isResolvingInitial = (settingsLoading && !wallpaperId) || isWaitingForCustomWallpaper;
    const background = isResolvingInitial ? (cachedBackground ?? defaultBackground) : resolvedBackground;
    const isLoading = isResolvingInitial && !cachedBackground;

    return { background, isLoading };
}