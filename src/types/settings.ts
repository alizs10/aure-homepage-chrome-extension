import type { PomodoroSettings } from "@/types/entities/pomodoro";
import type { ProgressSort } from "@/types/entities/progress";

//theme
export type Theme = "dark" | "light" | "system";

//wallpaper
export type Wallpaper = {
  id: string;
  name: string;
  description?: string;
  variantNames?: {
    light: string;
    dark: string;
  };
  variants: {
    light?: string;
    dark?: string;
  };
};

export {
  blurOptions,
  accentOptions,
  saturationOptions,
  styleOptions,
  type BlurSize,
  type Accent,
  type SaturationLevel,
  type UIStyle,
} from "@aure/ui/tokens";
import type { BlurSize, Accent, SaturationLevel, UIStyle } from "@aure/ui/tokens";

//wallpaper blur
export const wallpaperBlurOptions = [
  { key: "none", label: "Off", value: "0px" },
  { key: "xs", label: "Very Low", value: "2px" },
  { key: "sm", label: "Low", value: "4px" },
  { key: "md", label: "Medium", value: "8px" },
  { key: "lg", label: "High", value: "12px" },
  { key: "xl", label: "Very High", value: "16px" },
  { key: "2xl", label: "Ultra", value: "24px" },
  { key: "3xl", label: "Maximum", value: "32px" },
] as const;

export type WallpaperBlur = (typeof wallpaperBlurOptions)[number]["key"];

//wallpaper brightness
export const wallpaperBrightnessOptions = [
  { key: "25", label: "25%", value: "25%" },
  { key: "50", label: "50%", value: "50%" },
  { key: "75", label: "75%", value: "75%" },
  { key: "90", label: "90%", value: "90%" },
  { key: "100", label: "100%", value: "100%" },
  { key: "125", label: "125%", value: "125%" },
] as const;

export type WallpaperBrightness =
  (typeof wallpaperBrightnessOptions)[number]["key"];

//widgets
export type WidgetId =
  | "notes-and-checklists"
  | "calendar"
  | "mood-tracker"
  | "pet-house"
  | "pomodoro"
  | "counters"
  | "progresses";

// NEW: Tracks internal preferences for each specific widget
export type WidgetPreferences = {
  "notes-and-checklists": {
    showChecked: boolean;
  };
  "mood-tracker": {
    showChart: boolean;
  };
  pomodoro: PomodoroSettings;
  progresses: {
    sortBy: ProgressSort;
  };
};



//search engine
export type SearchEngineId =
  | "google"
  | "duckduckgo"
  | "brave"
  | "bing"
  | "yandex"
  | "gerdoo"
  | "chatgpt";

export interface SearchEngineOption {
  id: SearchEngineId;
  name: string;
  description: string;
  url: string;
  queryUrl: (query: string) => string;
  keywords?: string[];
  suggestUrl?: (query: string) => string;
  suggestOrigins?: string[];
  parseSuggestions?: (data: unknown) => string[];
}

// 🌟 Widget position in the grid
export type WidgetPosition = {
  widgetId: WidgetId;
  page: number;
  column: number;
  row: number;
  size: 1 | 2;
};

// 🌟 Complete layout configuration
export type WidgetLayout = {
  positions: WidgetPosition[];
  totalPages: number;
};

//settings
export interface Settings {
  schema_version: number;
  name: string;
  theme: Theme;
  wallpaper: "default" | string;
  wallpaper_blur?: WallpaperBlur;
  wallpaper_brightness?: WallpaperBrightness;
  blur: BlurSize;
  saturation?: SaturationLevel;
  ui_style?: UIStyle;
  glass_bg_color?: string;
  glass_bg_opacity?: number;
  solid_bg_color?: string;
  widgetPreferences?: Partial<WidgetPreferences>;
  accent: Accent;
  show_top_sites: boolean;
  show_favorites: boolean;
  show_folders: boolean;
  show_routines?: boolean;
  enable_ip_checker?: boolean;
  search_engine?: SearchEngineId;
  open_search_in_new_tab?: boolean;
  open_bookmarks_in_new_tab?: boolean;
  widget_layout?: WidgetLayout;
}
