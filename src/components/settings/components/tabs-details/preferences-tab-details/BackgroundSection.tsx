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

export interface BackgroundSectionProps {
    mode?: UIStyle;
    uiStyle?: UIStyle;
    glassBgColor?: string;
    glassBgOpacity?: number;
    solidBgColor?: string;
    onUpdate?: (updates: {
        glass_bg_color?: string;
        glass_bg_opacity?: number;
        solid_bg_color?: string;
    }) => void;
}

export default function BackgroundSection({
    mode,
    uiStyle: controlledUiStyle,
    glassBgColor,
    glassBgOpacity,
    solidBgColor,
    onUpdate,
}: BackgroundSectionProps = {}) {
    const { settings, update } = useSettingsStore();
    const { resolvedTheme } = useTheme();

    const isControlled = onUpdate !== undefined;
    const activeUiStyle = controlledUiStyle ?? settings?.ui_style ?? "glass";
    const uiStyle = mode ?? activeUiStyle;
    const isSolid = uiStyle === "solid";
    const isActiveMode = uiStyle === activeUiStyle;

    const [draftAlpha, setDraftAlpha] = useState<number | null>(null);
    const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const activeColorId = isSolid
        ? (isControlled ? solidBgColor : settings?.solid_bg_color)
        : (isControlled ? glassBgColor : settings?.glass_bg_color);
    const currentGlassOpacity = isControlled ? glassBgOpacity : settings?.glass_bg_opacity;
    const glassAlpha = draftAlpha ?? currentGlassOpacity ?? DEFAULT_GLASS_BG_OPACITY;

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

        const applyUpdate = onUpdate ?? update;
        if (isSolid) {
            void applyUpdate({ solid_bg_color: colorId });
        } else {
            void applyUpdate({
                glass_bg_color: colorId,
                glass_bg_opacity: colorId
                    ? (currentGlassOpacity ?? DEFAULT_GLASS_BG_OPACITY)
                    : currentGlassOpacity,
            });
        }
    };

    const handleOpacityChange = (val: number) => {
        setDraftAlpha(val);
        if (isActiveMode) {
            const resolvedColor = isControlled ? glassBgColor : settings?.glass_bg_color;
            const hex =
                resolveSurfaceBgHex(resolvedColor, resolvedTheme) ??
                DEFAULT_GLASS_BG_HEX;
            applyGlassCssImmediate(hex, val);
        }

        if (isControlled) {
            onUpdate({ glass_bg_opacity: val });
            setDraftAlpha(null);
            return;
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
