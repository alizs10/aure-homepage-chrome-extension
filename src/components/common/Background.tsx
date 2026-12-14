import { useEffect } from "react";
import { motion } from "framer-motion";
import { useWallpaperBackground } from "@/hooks/useWallpaperBackground";
import { useSettingsStore } from "@/stores";
import { wallpaperBlurOptions, wallpaperBrightnessOptions } from "@/types";
import { isFirefox } from "@/lib/browser";
import { isColor } from "@/features/wallpapers";
import { LOCAL_STORAGE_KEYS } from "@/constants/storage_keys";

function getCachedValue(key: string): string | undefined {
    try {
        return localStorage.getItem(key) ?? undefined;
    } catch {
        return undefined;
    }
}

export default function Background() {
    const { background, isLoading } = useWallpaperBackground();
    const isColorBg = isColor(background);

    const persistedBlur = useSettingsStore((s) => s.settings?.wallpaper_blur);
    const persistedBrightness = useSettingsStore((s) => s.settings?.wallpaper_brightness);
    const previewBlur = useSettingsStore((s) => s.preview?.wallpaper_blur);
    const previewBrightness = useSettingsStore((s) => s.preview?.wallpaper_brightness);

    const wallpaperBlur = previewBlur ?? persistedBlur ?? getCachedValue(LOCAL_STORAGE_KEYS.wallpaperBlur) ?? (isFirefox ? "xs" : "none");
    const wallpaperBrightness = previewBrightness ?? persistedBrightness ?? getCachedValue(LOCAL_STORAGE_KEYS.wallpaperBrightness) ?? "100";

    useEffect(() => {
        if (!persistedBlur) return;
        try {
            localStorage.setItem(LOCAL_STORAGE_KEYS.wallpaperBlur, persistedBlur);
        } catch {
            // Ignore storage errors
        }
    }, [persistedBlur]);

    useEffect(() => {
        if (!persistedBrightness) return;
        try {
            localStorage.setItem(LOCAL_STORAGE_KEYS.wallpaperBrightness, persistedBrightness);
        } catch {
            // Ignore storage errors
        }
    }, [persistedBrightness]);

    const blurOption = wallpaperBlurOptions.find((opt) => opt.key === wallpaperBlur);
    const brightnessOption = wallpaperBrightnessOptions.find((opt) => opt.key === wallpaperBrightness);

    const blurValue = blurOption?.value ?? "0px";
    const brightnessValue = brightnessOption?.value ?? "100%";

    if (isLoading || !background) {
        return null;
    }

    return (
        <motion.div
            style={{
                backgroundColor: isColorBg ? background : undefined,
                backgroundImage: isColorBg ? undefined : `url(${background})`,
            }}
            initial={false}
            animate={{
                filter: `blur(${blurValue}) brightness(${brightnessValue})`,
            }}
            transition={{
                filter: { ease: "easeOut", duration: 0.3 },
            }}
            className="absolute -inset-16 -z-1 bg-center bg-cover"
        />
    );
}