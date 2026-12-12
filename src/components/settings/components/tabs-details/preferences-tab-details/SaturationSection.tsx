import { useSettingsStore } from "@/stores";
import { saturationOptions, type SaturationLevel } from "@/types";
import { SettingOptionGroup } from "../../shared";

export default function SaturationSection({
    value,
    onChange,
}: {
    value?: SaturationLevel;
    onChange?: (val: SaturationLevel) => void;
} = {}) {
    const { settings, update } = useSettingsStore();
    const selectedSaturation = value !== undefined ? value : (settings?.saturation ?? "default");

    return (
        <SettingOptionGroup
            title="UI Saturation"
            value={selectedSaturation}
            onChange={(key) => {
                if (onChange) onChange(key);
                else update({ saturation: key });
            }}
            options={saturationOptions.map(({ key, label }) => ({ value: key, label }))}
        />
    );
}
