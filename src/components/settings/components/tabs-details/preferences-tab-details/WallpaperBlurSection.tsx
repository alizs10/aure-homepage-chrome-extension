import { Typography } from "@aure/ui/typography";
import { isFirefox } from "@/lib/browser";
import { useSettingsStore } from "@/stores";
import { wallpaperBlurOptions, type WallpaperBlur } from "@/types";
import { SettingOptionGroup } from "../../shared";

export default function WallpaperBlurSection({
    value,
    onChange,
}: {
    value?: string;
    onChange?: (val: string) => void;
} = {}) {
    const { settings, update } = useSettingsStore();
    const selectedBlur = value !== undefined ? value : (settings?.wallpaper_blur ?? "none");

    return (
        <SettingOptionGroup
            title="Wallpaper Blur"
            value={selectedBlur}
            onChange={(key) => {
                if (onChange) onChange(key);
                else update({ wallpaper_blur: key as WallpaperBlur });
            }}
            options={wallpaperBlurOptions.map(({ key, label }) => ({ value: key, label }))}
        >
            <Typography variant="xs" className="text-muted-foreground">
                {isFirefox
                    ? "Blurring the wallpaper directly is smoother on Firefox than heavy UI backdrop blur."
                    : "Softens detailed wallpapers so widgets and search text stay easy to read."}
            </Typography>
        </SettingOptionGroup>
    );
}
