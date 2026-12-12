import { useTheme } from "@/hooks/useTheme";
import { useSettingsStore } from "@/stores";
import { accentOptions, type Accent } from "@/types";
import { SettingOptionGroup } from "../../shared";

export default function AccentSection({
    value,
    onChange,
}: {
    value?: Accent;
    onChange?: (val: Accent) => void;
} = {}) {
    const { settings, update } = useSettingsStore();
    const selectedAccent = value !== undefined ? value : (settings?.accent ?? 'default');
    const { resolvedTheme: theme } = useTheme();

    return (
        <SettingOptionGroup
            title="Accent"
            value={selectedAccent}
            onChange={(id) => {
                if (onChange) onChange(id);
                else update({ accent: id });
            }}
            options={accentOptions.map(({ id, label, light, dark }) => ({
                value: id,
                label,
                swatch: theme === 'light' ? light : dark,
            }))}
        />
    );
}