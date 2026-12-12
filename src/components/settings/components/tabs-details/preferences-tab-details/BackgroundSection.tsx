import { useEffect, useRef, useState } from "react";
import { Badge } from "@aure/ui/badge";
import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { Slider } from "@aure/ui/slider";
import { SOLID_COLOR_WALLPAPERS } from "@/features/wallpapers";
import { useTheme } from "@/hooks/useTheme";
import { useSettingsStore } from "@/stores";
import type { UIStyle } from "@/types";
import {
    DEFAULT_GLASS_BG_HEX,
    DEFAULT_GLASS_BG_OPACITY,
    hexToRgba,
    resolveSurfaceBgHex,
} from "@/lib/surface-style";
import { SettingOptionGroup } from "../../shared";

export default function BackgroundSection({ mode }: { mode?: UIStyle } = {}) {
    const { settings, update } = useSettingsStore();
    const { resolvedTheme } = useTheme();

    const activeUiStyle = settings?.ui_style ?? "glass";
    const uiStyle = mode ?? activeUiStyle;
    const isSolid = uiStyle === "solid";
    const isActiveMode = uiStyle === activeUiStyle;

    const [draftAlpha, setDraftAlpha] = useState<number | null>(null);
    const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const activeColorId = isSolid ? settings?.solid_bg_color : settings?.glass_bg_color;
    const glassAlpha = draftAlpha ?? settings?.glass_bg_opacity ?? DEFAULT_GLASS_BG_OPACITY;

    useEffect(() => {
        return () => {
            if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
        };
    }, []);

    const applyGlassCssImmediate = (hex: string, alpha: number) => {
        const rootStyle = document.documentElement.style;
        rootStyle.setProperty("--glass-background", hexToRgba(hex, alpha));
        rootStyle.setProperty("--glass-background-sm", hexToRgba(hex, Math.min(100, alpha + 2)));
    };

    const handleSelectColor = (colorId: string | undefined) => {
        if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
        setDraftAlpha(null);

        if (isSolid) {
            void update({ solid_bg_color: colorId });
        } else {
            void update({
                glass_bg_color: colorId,
                glass_bg_opacity: colorId
                    ? (settings?.glass_bg_opacity ?? DEFAULT_GLASS_BG_OPACITY)
                    : settings?.glass_bg_opacity,
            });
        }
    };

    const handleOpacityChange = (val: number) => {
        setDraftAlpha(val);
        if (isActiveMode) {
            const hex =
                resolveSurfaceBgHex(settings?.glass_bg_color, resolvedTheme) ??
                DEFAULT_GLASS_BG_HEX;
            applyGlassCssImmediate(hex, val);
        }

        if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
        commitTimerRef.current = setTimeout(() => {
            void update({ glass_bg_opacity: val }).finally(() => {
                setDraftAlpha(null);
            });
        }, 200);
    };

    return (
        <div className="flex flex-col gap-y-6">
            <SettingOptionGroup
                title="UI Background"
                value={activeColorId ?? ""}
                onChange={(id) => handleSelectColor(id || undefined)}
                leadingOption={
                    <Button
                        size="sm"
                        variant={!activeColorId ? "primary-active" : "primary"}
                        onClick={() => handleSelectColor(undefined)}
                    >
                        <Typography variant="xs" weight="medium">Default</Typography>
                    </Button>
                }
                options={SOLID_COLOR_WALLPAPERS.map((wp) => ({
                    value: wp.id,
                    label: wp.name,
                    swatch: resolveSurfaceBgHex(wp.id, resolvedTheme),
                }))}
            />

            {!isSolid && (
                <div className="w-full flex flex-col gap-y-2">
                    <div className="flex items-center justify-between gap-x-4">
                        <Typography as="h4" variant="sm" weight="semibold">
                            Background Opacity
                        </Typography>
                        <Badge variant="secondary" size="md" className="dir-ltr">
                            {glassAlpha}%
                        </Badge>
                    </div>
                    <Slider
                        aria-label="Glass background opacity"
                        min={0}
                        max={80}
                        step={5}
                        value={glassAlpha}
                        onChange={handleOpacityChange}
                    />
                    <Typography variant="xs" className="text-muted-foreground">
                        Adjusts how translucent or opaque glass surfaces appear over your wallpaper.
                    </Typography>
                </div>
            )}
        </div>
    );
}
