import { Typography } from "@aure/ui/typography";
import { ChooseTheme } from "@/components/wizard/components/ChooseTheme";
import { useTheme } from "@/hooks/useTheme";
import { useSettingsStore } from "@/stores";
import { SettingSection } from "../../shared";
import AccentSection from "./AccentSection";
import StyleSection from "./StyleSection";
import { WallpapersSection } from "./WallpapersSection";
import WallpaperBrightnessSection from "./WallpaperBrightnessSection";

export default function PreferencesTabDetails() {
    const { settings, update } = useSettingsStore();
    const { resolvedTheme } = useTheme();

    return (
        <div className="h-fit flex-1 flex flex-col gap-8">
            {/* --- Theme & Accent --- */}
            <SettingSection
                title="Theme & Accent"
                description="Choose light or dark appearance and your accent color."
                divided
                contentClassName="gap-y-6"
            >
                <div className="flex flex-col gap-y-2">
                    <Typography as="h4" variant="sm" weight="semibold">
                        Choose Theme
                    </Typography>
                    <ChooseTheme
                        value={settings?.theme ?? resolvedTheme}
                        onChange={(t) => update({ theme: t })}
                        wallpaper={settings?.wallpaper}
                    />
                </div>
                <AccentSection />
            </SettingSection>

            {/* --- Wallpaper --- */}
            <SettingSection
                title="Wallpaper"
                description="Pick a background image or solid color and adjust its brightness."
                divided
                contentClassName="gap-y-6"
            >
                <WallpapersSection />
                <WallpaperBrightnessSection />
            </SettingSection>

            {/* --- UI Style --- */}
            <StyleSection />
        </div>
    );
}
