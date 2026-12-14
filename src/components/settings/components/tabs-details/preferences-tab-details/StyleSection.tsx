import { useState } from "react";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@aure/ui/tabs";
import { Typography } from "@aure/ui/typography";
import { cn } from "@/lib/util";
import { useSettingsStore } from "@/stores";
import {
    styleOptions,
    type BlurSize,
    type SaturationLevel,
    type UIStyle,
    type WallpaperBlur,
} from "@/types";
import { SettingSection } from "../../shared";
import BackgroundSection from "./BackgroundSection";
import BlurSection from "./BlurSection";
import SaturationSection from "./SaturationSection";
import WallpaperBlurSection from "./WallpaperBlurSection";

export const GLASS_PRESETS: {
    id: string;
    label: string;
    bgColor: string | undefined;
    opacity: number;
    blur: BlurSize;
    saturation: SaturationLevel;
    wallpaperBlur: WallpaperBlur;
}[] = [
    {
        id: "clear",
        label: "Clear",
        bgColor: "solid-soft",
        opacity: 15,
        blur: "sm",
        saturation: "normal",
        wallpaperBlur: "none",
    },
    {
        id: "balanced",
        label: "Balanced",
        bgColor: "solid-soft",
        opacity: 20,
        blur: "lg",
        saturation: "vivid",
        wallpaperBlur: "none",
    },
    {
        id: "frosted",
        label: "Frosted",
        bgColor: "solid-soft",
        opacity: 30,
        blur: "2xl",
        saturation: "vivid",
        wallpaperBlur: "none",
    },
    {
        id: "smooth",
        label: "Smooth",
        bgColor: "solid-soft",
        opacity: 25,
        blur: "none",
        saturation: "default",
        wallpaperBlur: "md",
    },
];

export interface StyleValues {
    ui_style?: UIStyle;
    glass_bg_color?: string;
    glass_bg_opacity?: number;
    solid_bg_color?: string;
    blur?: BlurSize;
    saturation?: SaturationLevel;
    wallpaper_blur?: WallpaperBlur;
}

export default function StyleSection({
    value,
    onChange,
    styleValues,
    onUpdateStyle,
}: {
    value?: UIStyle;
    onChange?: (val: UIStyle) => void;
    styleValues?: StyleValues;
    onUpdateStyle?: (updates: Partial<StyleValues>) => void;
} = {}) {
    const { settings, update } = useSettingsStore();
    const isControlled = onUpdateStyle !== undefined || styleValues !== undefined;
    const activeValues: StyleValues = isControlled
        ? (styleValues ?? {})
        : {
              ui_style: settings?.ui_style,
              glass_bg_color: settings?.glass_bg_color,
              glass_bg_opacity: settings?.glass_bg_opacity,
              solid_bg_color: settings?.solid_bg_color,
              blur: settings?.blur,
              saturation: settings?.saturation,
              wallpaper_blur: settings?.wallpaper_blur,
          };

    const selectedStyle: UIStyle = value !== undefined ? value : (activeValues.ui_style ?? "glass");
    const [customSelected, setCustomSelected] = useState(false);

    const applyUpdates = (updates: Partial<StyleValues>) => {
        if (onUpdateStyle) onUpdateStyle(updates);
        else void update(updates);
    };

    const handleChange = (nextStyle: UIStyle) => {
        if (onChange) onChange(nextStyle);
        else applyUpdates({ ui_style: nextStyle });
    };

    const matchedPreset = GLASS_PRESETS.find(
        (preset) =>
            (activeValues.glass_bg_color || undefined) === preset.bgColor &&
            (activeValues.glass_bg_opacity ?? 8) === preset.opacity &&
            (activeValues.blur ?? "md") === preset.blur &&
            (activeValues.saturation ?? "default") === preset.saturation &&
            (activeValues.wallpaper_blur ?? "none") === preset.wallpaperBlur,
    )?.id;

    const activePresetTab = customSelected || !matchedPreset ? "custom" : matchedPreset;
    const isLocked = activePresetTab !== "custom";

    return (
        <Tabs<UIStyle>
            value={selectedStyle}
            onValueChange={handleChange}
            size="sm"
        >
            <SettingSection
                title="UI Style"
                description="Switch between translucent Glass and opaque Solid surfaces."
                divided
                contentClassName="gap-y-6"
                action={
                    <TabsList className="w-fit">
                        {styleOptions.map(({ id, label }) => (
                            <TabsTab key={id} value={id}>
                                {label}
                            </TabsTab>
                        ))}
                    </TabsList>
                }
            >
                <TabsPanel value="glass" className="flex flex-col gap-y-6">
                    <div className="flex flex-col gap-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Typography as="h4" variant="sm" weight="semibold">
                                Glass Presets
                            </Typography>
                            <Tabs<string>
                                value={activePresetTab}
                                onValueChange={(presetId) => {
                                    if (presetId === "custom") {
                                        setCustomSelected(true);
                                        return;
                                    }
                                    const preset = GLASS_PRESETS.find((p) => p.id === presetId);
                                    if (!preset) return;
                                    setCustomSelected(false);
                                    applyUpdates({
                                        glass_bg_color: preset.bgColor,
                                        glass_bg_opacity: preset.opacity,
                                        blur: preset.blur,
                                        saturation: preset.saturation,
                                        wallpaper_blur: preset.wallpaperBlur,
                                    });
                                }}
                                size="sm"
                                className="w-fit max-w-full shrink-0"
                            >
                                <TabsList className="w-fit max-w-full overflow-x-auto scrollbar-none">
                                    {GLASS_PRESETS.map((preset) => (
                                        <TabsTab key={preset.id} value={preset.id}>
                                            {preset.label}
                                        </TabsTab>
                                    ))}
                                    <TabsTab value="custom">Custom</TabsTab>
                                </TabsList>
                            </Tabs>
                        </div>
                        <Typography variant="xs" className="text-muted-foreground">
                            {isLocked
                                ? "Preset active. Switch to Custom to fine-tune individual glass settings."
                                : "Custom mode enabled. Adjust background, opacity, blur, and saturation below."}
                        </Typography>
                    </div>

                    <div
                        aria-disabled={isLocked}
                        className={cn(
                            "flex flex-col gap-y-6 transition-opacity duration-200",
                            isLocked && "opacity-50 pointer-events-none select-none",
                        )}
                    >
                        <BackgroundSection
                            mode="glass"
                            uiStyle={selectedStyle}
                            glassBgColor={activeValues.glass_bg_color}
                            glassBgOpacity={activeValues.glass_bg_opacity}
                            solidBgColor={activeValues.solid_bg_color}
                            onUpdate={isControlled ? applyUpdates : undefined}
                        />
                        <BlurSection
                            value={isControlled ? (activeValues.blur ?? "md") : undefined}
                            onChange={isControlled ? (b) => applyUpdates({ blur: b }) : undefined}
                        />
                        <SaturationSection
                            value={isControlled ? (activeValues.saturation ?? "default") : undefined}
                            onChange={isControlled ? (s) => applyUpdates({ saturation: s }) : undefined}
                        />
                        <WallpaperBlurSection
                            value={isControlled ? (activeValues.wallpaper_blur ?? "none") : undefined}
                            onChange={isControlled ? (wb) => applyUpdates({ wallpaper_blur: wb as WallpaperBlur }) : undefined}
                        />
                    </div>
                </TabsPanel>

                <TabsPanel value="solid" className="flex flex-col gap-y-6">
                    <BackgroundSection
                        mode="solid"
                        uiStyle={selectedStyle}
                        glassBgColor={activeValues.glass_bg_color}
                        glassBgOpacity={activeValues.glass_bg_opacity}
                        solidBgColor={activeValues.solid_bg_color}
                        onUpdate={isControlled ? applyUpdates : undefined}
                    />
                    <WallpaperBlurSection
                        value={isControlled ? (activeValues.wallpaper_blur ?? "none") : undefined}
                        onChange={isControlled ? (wb) => applyUpdates({ wallpaper_blur: wb as WallpaperBlur }) : undefined}
                    />
                </TabsPanel>
            </SettingSection>
        </Tabs>
    );
}
