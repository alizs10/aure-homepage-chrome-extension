import { Typography } from "@aure/ui/typography";
import { isFirefox } from "@/lib/browser";
import { useSettingsStore } from "@/stores";
import { blurOptions, type BlurSize } from "@/types";
import { SettingOptionGroup } from "../../shared";

export default function BlurSection({
    value,
    onChange,
}: {
    value?: BlurSize;
    onChange?: (val: BlurSize) => void;
} = {}) {
    const { settings, update } = useSettingsStore();
    const selectedBlur = value !== undefined ? value : (settings?.blur ?? 'md');

    return (
        <SettingOptionGroup
            title="UI Blur"
            value={selectedBlur}
            onChange={(key) => {
                if (onChange) onChange(key);
                else update({ blur: key });
            }}
            options={blurOptions.map(({ key, label }) => ({ value: key, label }))}
        >
            <Typography variant="xs" className="text-muted-foreground">
                {isFirefox
                    ? "Firefox may render heavy backdrop blur slower on large surfaces; None or XS is recommended."
                    : "Higher blur softens busy wallpapers behind cards at a slight GPU cost."}
            </Typography>
        </SettingOptionGroup>
    );
}