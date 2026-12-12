import { Typography } from "@aure/ui/typography";
import { Toggle } from "@aure/ui/toggle";
import { useSettingsStore } from "@/stores";
import { toast } from "@aure/ui/toast";
import { SettingCard, SettingSection } from "../../../shared";

const VISIBILITY_OPTIONS = [
  {
    key: "show_top_sites",
    label: "Show top sites",
    toastLabel: "Top sites",
  },
  {
    key: "show_favorites",
    label: "Show favorite websites",
    toastLabel: "Favorite websites",
  },
  {
    key: "show_folders",
    label: "Show folders",
    toastLabel: "Folders",
  },
  {
    key: "show_routines",
    label: "Show routines",
    toastLabel: "Routines",
  },
] as const;

export default function BookmarkVisibilitySection() {
  const { settings, update } = useSettingsStore();

  const handleToggle = async (
    key: (typeof VISIBILITY_OPTIONS)[number]["key"],
    toastLabel: string,
    checked: boolean,
  ) => {
    await update({ [key]: checked });
    toast.success(`${toastLabel} ${checked ? "shown" : "hidden"} on Home`);
  };

  return (
    <SettingSection title="Display Options">
      <SettingCard className="gap-y-3">
        {VISIBILITY_OPTIONS.map(({ key, label, toastLabel }) => (
          <Toggle
            key={key}
            size="sm"
            checked={settings?.[key] ?? true}
            onCheckedChange={(checked) => handleToggle(key, toastLabel, checked)}
            leftLabel={
              <Typography variant="sm" weight="medium">
                {label}
              </Typography>
            }
          />
        ))}
      </SettingCard>
    </SettingSection>
  );
}
