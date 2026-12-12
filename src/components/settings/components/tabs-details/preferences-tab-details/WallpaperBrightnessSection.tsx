import { useSettingsStore } from "@/stores";
import { wallpaperBrightnessOptions, type WallpaperBrightness } from "@/types";
import { SettingOptionGroup } from "../../shared";

export default function WallpaperBrightnessSection({
    value,
    onChange,
}: {
    value?: string;
    onChange?: (val: string) => void;
} = {}) {
    const { settings, update } = useSettingsStore();
    const selectedBrightness = value !== undefined ? value : (settings?.wallpaper_brightness ?? "100");

    return (
        <SettingOptionGroup
            title="Wallpaper Brightness"
            value={selectedBrightness}
            onChange={(key) => {
                if (onChange) onChange(key);
                else update({ wallpaper_brightness: key as WallpaperBrightness });
            }}
            options={wallpaperBrightnessOptions.map(({ key, label }) => ({ value: key, label }))}
        />
    );
}
