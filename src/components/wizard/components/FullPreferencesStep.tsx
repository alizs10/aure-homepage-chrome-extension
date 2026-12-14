import { Typography } from "@aure/ui/typography";
import { SettingSection } from "@/components/settings/components/shared";
import { ChooseTheme } from "./ChooseTheme";
import { WallpapersSection } from "@/components/settings/components/tabs-details/preferences-tab-details/WallpapersSection";
import WallpaperBrightnessSection from "@/components/settings/components/tabs-details/preferences-tab-details/WallpaperBrightnessSection";
import AccentSection from "@/components/settings/components/tabs-details/preferences-tab-details/AccentSection";
import StyleSection, {
  type StyleValues,
} from "@/components/settings/components/tabs-details/preferences-tab-details/StyleSection";
import type { Accent, Theme } from "@/types";

export interface FullPreferencesStepProps {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  wallpaper: string;
  onWallpaperChange: (wallpaper: string) => void;
  wallpaperBrightness: string;
  onWallpaperBrightnessChange: (brightness: string) => void;
  accent: Accent;
  onAccentChange: (accent: Accent) => void;
  styleValues: StyleValues;
  onUpdateStyle: (updates: Partial<StyleValues>) => void;
}

const WIZARD_PREFERENCES_GRID_COLS =
  "grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 gap-2 lg:gap-4 p-1";

export function FullPreferencesStep({
  theme,
  onThemeChange,
  wallpaper,
  onWallpaperChange,
  wallpaperBrightness,
  onWallpaperBrightnessChange,
  accent,
  onAccentChange,
  styleValues,
  onUpdateStyle,
}: FullPreferencesStepProps) {
  return (
    <div className="flex flex-col gap-y-8 w-full p-5 sm:p-7">
      {/* Theme & Accent */}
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
            value={theme}
            onChange={onThemeChange}
            wallpaper={wallpaper}
            gridClassName={WIZARD_PREFERENCES_GRID_COLS}
          />
        </div>
        <AccentSection value={accent} onChange={onAccentChange} />
      </SettingSection>

      {/* Wallpaper */}
      <SettingSection
        title="Wallpaper"
        description="Pick a background image or solid color and adjust its brightness."
        divided
        contentClassName="gap-y-6"
      >
        <WallpapersSection
          value={wallpaper}
          onSelect={onWallpaperChange}
          gridClassName={WIZARD_PREFERENCES_GRID_COLS}
        />
        <WallpaperBrightnessSection
          value={wallpaperBrightness}
          onChange={onWallpaperBrightnessChange}
        />
      </SettingSection>

      {/* UI Style */}
      <StyleSection
        value={styleValues.ui_style}
        onChange={(nextStyle) => onUpdateStyle({ ui_style: nextStyle })}
        styleValues={styleValues}
        onUpdateStyle={onUpdateStyle}
      />
    </div>
  );
}
