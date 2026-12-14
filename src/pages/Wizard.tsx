import { useSettingsStore } from "@/stores";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Navigate, useNavigate } from "react-router-dom";
import type {
  Accent,
  BlurSize,
  SaturationLevel,
  SearchEngineId,
  Settings,
  UIStyle,
  WallpaperBlur,
  WallpaperBrightness,
} from "@/types";
import {
  GLASS_PRESETS,
  type StyleValues,
} from "@/components/settings/components/tabs-details/preferences-tab-details/StyleSection";
import {
  wizardSchema,
  type WizardFormValues,
} from "@/components/wizard/validation/wizard-schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { WizardContent } from "@/components/wizard/WizardContent";
import { WizardNavigation } from "@/components/wizard/components/WizardNavigation";
import { WizardWelcome } from "@/components/wizard/components/WizardWelcome";
import { STEPS } from "@/components/wizard/constants/steps";
import { toast } from "@aure/ui/toast";
import { DEFAULT_WIDGET_LAYOUT } from "@/constants/widget-weights";
import { isFirefox } from "@/lib/browser";
import { seedDefaultFolders, useFoldersStore } from "@/features/bookmarks";
import { CURRENT_SCHEMA_VERSION } from "@/lib/migrations";
import { Typography } from "@aure/ui/typography";

export default function Wizard() {
  const save = useSettingsStore((s) => s.save);
  const settings = useSettingsStore((s) => s.settings);
  const isImporting = useSettingsStore((s) => s.isImporting);
  const updatePreview = useSettingsStore((s) => s.updatePreview);
  const setPreview = useSettingsStore((s) => s.setPreview);

  const [viewMode, setViewMode] = useState<"welcome" | "wizard">("welcome");
  const [currentStep, setCurrentStep] = useState(1);
  const navigate = useNavigate();

  const defaultPreset =
    GLASS_PRESETS.find((p) => p.id === (isFirefox ? "smooth" : "frosted")) ??
    GLASS_PRESETS[0];

  const initialDefaults: WizardFormValues = {
    name: "",
    theme: "system",
    wallpaper: "default",
    wallpaper_brightness: "100",
    wallpaper_blur: defaultPreset.wallpaperBlur,
    accent: "golden",
    blur: defaultPreset.blur,
    saturation: defaultPreset.saturation,
    ui_style: "glass",
    glass_bg_color: defaultPreset.bgColor,
    glass_bg_opacity: defaultPreset.opacity,
    solid_bg_color: undefined,
    search_engine: "google",
    open_search_in_new_tab: false,
    enable_ip_checker: false,
  };

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    trigger,
    formState: { errors },
  } = useForm<WizardFormValues>({
    resolver: zodResolver(wizardSchema),
    mode: "onChange",
    defaultValues: initialDefaults,
  });

  const theme = watch("theme");
  const wallpaper = watch("wallpaper");
  const wallpaperBrightness = watch("wallpaper_brightness") ?? "100";
  const wallpaperBlur =
    (watch("wallpaper_blur") as WallpaperBlur) ?? defaultPreset.wallpaperBlur;
  const accent = (watch("accent") as Accent) ?? "golden";
  const blur = (watch("blur") as BlurSize) ?? defaultPreset.blur;
  const saturation =
    (watch("saturation") as SaturationLevel) ?? defaultPreset.saturation;
  const uiStyle = (watch("ui_style") as UIStyle) ?? "glass";
  const glassBgColor = watch("glass_bg_color");
  const glassBgOpacity = watch("glass_bg_opacity") ?? defaultPreset.opacity;
  const solidBgColor = watch("solid_bg_color");
  const searchEngine = (watch("search_engine") as SearchEngineId) ?? "google";
  const openSearchInNewTab = watch("open_search_in_new_tab") ?? false;
  const enableIpChecker = watch("enable_ip_checker") ?? false;

  // Reactively apply live preview on mount and whenever appearance preferences change
  useEffect(() => {
    updatePreview({
      theme,
      wallpaper,
      wallpaper_brightness: wallpaperBrightness as WallpaperBrightness,
      wallpaper_blur: wallpaperBlur,
      accent,
      blur,
      saturation,
      ui_style: uiStyle,
      glass_bg_color: glassBgColor,
      glass_bg_opacity: glassBgOpacity,
      solid_bg_color: solidBgColor,
    });

    return () => {
      setPreview(null);
    };
  }, [
    theme,
    wallpaper,
    wallpaperBrightness,
    wallpaperBlur,
    accent,
    blur,
    saturation,
    uiStyle,
    glassBgColor,
    glassBgOpacity,
    solidBgColor,
    updatePreview,
    setPreview,
  ]);

  const handleThemeChange = (newTheme: "light" | "dark" | "system") => {
    setValue("theme", newTheme, { shouldDirty: true });
  };

  const handleWallpaperChange = (id: string) => {
    setValue("wallpaper", id, { shouldDirty: true });
  };

  const handleBrightnessChange = (brightness: string) => {
    setValue("wallpaper_brightness", brightness, { shouldDirty: true });
  };

  const handleAccentChange = (accentVal: Accent) => {
    setValue("accent", accentVal, { shouldDirty: true });
  };

  const handleStyleUpdate = (updates: Partial<StyleValues>) => {
    if ("ui_style" in updates) {
      setValue("ui_style", updates.ui_style, { shouldDirty: true });
    }
    if ("glass_bg_color" in updates) {
      setValue("glass_bg_color", updates.glass_bg_color, { shouldDirty: true });
    }
    if ("glass_bg_opacity" in updates) {
      setValue("glass_bg_opacity", updates.glass_bg_opacity, { shouldDirty: true });
    }
    if ("solid_bg_color" in updates) {
      setValue("solid_bg_color", updates.solid_bg_color, { shouldDirty: true });
    }
    if ("blur" in updates) {
      setValue("blur", updates.blur, { shouldDirty: true });
    }
    if ("saturation" in updates) {
      setValue("saturation", updates.saturation, { shouldDirty: true });
    }
    if ("wallpaper_blur" in updates) {
      setValue("wallpaper_blur", updates.wallpaper_blur, { shouldDirty: true });
    }
  };

  const handleSearchEngineChange = (engineId: SearchEngineId) => {
    setValue("search_engine", engineId, { shouldDirty: true });
  };

  const handleToggleOpenSearchInNewTab = (enabled: boolean) => {
    setValue("open_search_in_new_tab", enabled, { shouldDirty: true });
  };

  const handleToggleIpChecker = (enabled: boolean) => {
    setValue("enable_ip_checker", enabled, { shouldDirty: true });
  };

  async function next() {
    switch (currentStep) {
      case 1: {
        const valid = await trigger("name");
        if (!valid) return;
        break;
      }
      case 2:
      case 3:
        break;
      case 4:
        handleSubmit(onSubmit)();
        return;
    }
    setCurrentStep((s) => Math.min(s + 1, STEPS.length));
  }

  function prev() {
    if (currentStep === 1) {
      setViewMode("welcome");
      return;
    }
    setCurrentStep((s) => Math.max(s - 1, 1));
  }

  const onSubmit = async (data: WizardFormValues) => {
    const settingsToSave: Settings = {
      schema_version: CURRENT_SCHEMA_VERSION,
      name: data.name,
      theme: data.theme,
      wallpaper: data.wallpaper,
      wallpaper_blur:
        (data.wallpaper_blur as WallpaperBlur) || defaultPreset.wallpaperBlur,
      wallpaper_brightness:
        (data.wallpaper_brightness as WallpaperBrightness) || "100",
      blur: (data.blur as BlurSize) || defaultPreset.blur,
      saturation:
        (data.saturation as SaturationLevel) || defaultPreset.saturation,
      ui_style: data.ui_style || "glass",
      glass_bg_color: data.glass_bg_color,
      glass_bg_opacity: data.glass_bg_opacity ?? defaultPreset.opacity,
      solid_bg_color: data.solid_bg_color,
      accent: (data.accent as Accent) || "golden",
      search_engine: (data.search_engine as SearchEngineId) || "google",
      open_search_in_new_tab: data.open_search_in_new_tab ?? false,
      open_bookmarks_in_new_tab: false,
      show_top_sites: true,
      show_favorites: true,
      show_folders: true,
      show_routines: true,
      enable_ip_checker: data.enable_ip_checker ?? false,
      widget_layout: DEFAULT_WIDGET_LAYOUT,
    };

    await seedDefaultFolders();
    await useFoldersStore.getState().initialize();
    setPreview(null);
    await save(settingsToSave);
    toast.success("Welcome to Aure Homepage! Your setup is ready.");
    navigate("/", { replace: true });
  };

  if (settings && !isImporting) {
    return <Navigate to="/" replace />;
  }

  const activeStepMeta = STEPS[currentStep - 1] ?? STEPS[0];

  return (
    <div className="relative z-10 w-full flex-1 min-h-0 flex flex-col items-center justify-center p-3 sm:p-6 lg:p-8">
      {/* 🌟 Single Unified Glass Card with Locked Height */}
      <section
        className="w-full max-w-6xl h-full max-h-[88vh] rounded-3xl flex flex-col relative z-0"
        aria-label="Setup Wizard"
      >
        <div aria-hidden="true" className="glass absolute inset-0 -z-10 rounded-[inherit] pointer-events-none" />
        {viewMode === "welcome" ? (
          /* Welcome / Choice View */
          <WizardWelcome onStartNew={() => setViewMode("wizard")} />
        ) : (
          /* Wizard Steps View */
          <>
            {/* 🌟 Card Header */}
            <header className="sticky top-0 flex-none flex flex-col gap-y-0.5 p-5 sm:p-7">
              <Typography variant="md" weight="bold">
                {activeStepMeta.title}
              </Typography>
              <Typography variant="xs" className="text-muted-foreground">
                {activeStepMeta.description}
              </Typography>
            </header>

            {/* 🌟 Card Body (Scrollable, full-width content area) */}
            <main className="flex-1 min-h-0 overflow-y-scroll scrollbar-none">
              <WizardContent
                currentStep={currentStep}
                register={register}
                errors={errors}
                theme={theme}
                wallpaper={wallpaper}
                wallpaperBrightness={wallpaperBrightness}
                accent={accent}
                styleValues={{
                  ui_style: uiStyle,
                  glass_bg_color: glassBgColor,
                  glass_bg_opacity: glassBgOpacity,
                  solid_bg_color: solidBgColor,
                  blur,
                  saturation,
                  wallpaper_blur: wallpaperBlur,
                }}
                searchEngine={searchEngine}
                openSearchInNewTab={openSearchInNewTab}
                enableIpChecker={enableIpChecker}
                onThemeChange={handleThemeChange}
                onWallpaperChange={handleWallpaperChange}
                onBrightnessChange={handleBrightnessChange}
                onAccentChange={handleAccentChange}
                onStyleUpdate={handleStyleUpdate}
                onSearchEngineChange={handleSearchEngineChange}
                onToggleOpenSearchInNewTab={handleToggleOpenSearchInNewTab}
                onToggleIpChecker={handleToggleIpChecker}
                onNext={next}
              />
            </main>

            {/* 🌟 Card Footer */}
            <footer className="flex-none p-5 sm:p-7">
              <WizardNavigation
                currentStep={currentStep}
                isLastStep={currentStep === STEPS.length}
                onPrev={prev}
                onNext={next}
              />
            </footer>
          </>
        )}
      </section>
    </div>
  );
}
