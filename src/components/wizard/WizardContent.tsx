import type { Accent, SearchEngineId, Theme } from "@/types";
import type { StyleValues } from "@/components/settings/components/tabs-details/preferences-tab-details/StyleSection";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import type { WizardFormValues } from "./validation/wizard-schema";
import { EnterName } from "./components/EnterName";
import { FullPreferencesStep } from "./components/FullPreferencesStep";
import { ChooseSearchEngine } from "./components/ChooseSearchEngine";
import { PrivacyAndPermissions } from "./components/PrivacyAndPermissions";

export interface WizardContentProps {
    currentStep: number;
    register: UseFormRegister<WizardFormValues>;
    errors: FieldErrors<WizardFormValues>;
    theme: Theme;
    wallpaper: string;
    wallpaperBrightness: string;
    accent: Accent;
    styleValues: StyleValues;
    searchEngine: SearchEngineId | string;
    openSearchInNewTab: boolean;
    enableIpChecker: boolean;
    onThemeChange: (theme: Theme) => void;
    onWallpaperChange: (id: string) => void;
    onBrightnessChange: (brightness: string) => void;
    onAccentChange: (accent: Accent) => void;
    onStyleUpdate: (updates: Partial<StyleValues>) => void;
    onSearchEngineChange: (engineId: SearchEngineId) => void;
    onToggleOpenSearchInNewTab: (enabled: boolean) => void;
    onToggleIpChecker: (enabled: boolean) => void;
    onNext: () => void;
}

export function WizardContent({
    currentStep,
    register,
    errors,
    theme,
    wallpaper,
    wallpaperBrightness,
    accent,
    styleValues,
    searchEngine,
    openSearchInNewTab,
    enableIpChecker,
    onThemeChange,
    onWallpaperChange,
    onBrightnessChange,
    onAccentChange,
    onStyleUpdate,
    onSearchEngineChange,
    onToggleOpenSearchInNewTab,
    onToggleIpChecker,
    onNext,
}: WizardContentProps) {
    switch (currentStep) {
        case 1:
            return (
                <EnterName
                    register={register}
                    errors={errors}
                    onNext={onNext}
                />
            );
        case 2:
            return (
                <FullPreferencesStep
                    theme={theme}
                    onThemeChange={onThemeChange}
                    wallpaper={wallpaper}
                    onWallpaperChange={onWallpaperChange}
                    wallpaperBrightness={wallpaperBrightness}
                    onWallpaperBrightnessChange={onBrightnessChange}
                    accent={accent}
                    onAccentChange={onAccentChange}
                    styleValues={styleValues}
                    onUpdateStyle={onStyleUpdate}
                />
            );
        case 3:
            return (
                <ChooseSearchEngine
                    value={searchEngine}
                    onChange={onSearchEngineChange}
                    openInNewTab={openSearchInNewTab}
                    onToggleOpenInNewTab={onToggleOpenSearchInNewTab}
                />
            );
        case 4:
            return (
                <PrivacyAndPermissions
                    enableIpChecker={enableIpChecker}
                    onToggleIpChecker={onToggleIpChecker}
                />
            );
        default:
            return null;
    }
}
