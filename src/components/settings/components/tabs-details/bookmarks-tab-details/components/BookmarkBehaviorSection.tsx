import { useSettingsStore } from "@/stores";
import { toast } from "@aure/ui/toast";
import { SettingSection, SettingToggleRow } from "../../../shared";

export default function BookmarkBehaviorSection() {
  const { settings, update } = useSettingsStore();
  const openInNewTab = settings?.open_bookmarks_in_new_tab ?? false;

  const handleToggleOpenInNewTab = async (checked: boolean) => {
    await update({ open_bookmarks_in_new_tab: checked });
    toast.success(
      checked
        ? "Bookmarks will now open in a new tab"
        : "Bookmarks will now open in the current tab",
    );
  };

  return (
    <SettingSection title="Bookmark Behavior">
      <SettingToggleRow
        asCard
        label="Open Bookmarks in New Tab"
        description="Open bookmarks, favorites, and folder websites in a new tab instead of the current tab."
        checked={openInNewTab}
        onCheckedChange={handleToggleOpenInNewTab}
      />
    </SettingSection>
  );
}
