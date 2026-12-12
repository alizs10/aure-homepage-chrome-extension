import { Typography } from "@aure/ui/typography";
import { SearchEnginePicker } from "@/components/common/SearchEnginePicker";
import { getSearchEngine } from "@/constants/searchEngines";
import { useSettingsStore } from "@/stores";
import { toast } from "@aure/ui/toast";
import type { SearchEngineId } from "@/types";
import { SettingSection, SettingToggleRow } from "../../shared";

export default function SearchTabDetails() {
  const { settings, update } = useSettingsStore();
  const currentEngineId = settings?.search_engine ?? "google";
  const openInNewTab = settings?.open_search_in_new_tab ?? false;

  const handleSelectEngine = async (id: SearchEngineId) => {
    const target = getSearchEngine(id);
    await update({ search_engine: id });
    toast.success(`Search engine set to ${target.name}`);
  };

  const handleToggleOpenInNewTab = async (checked: boolean) => {
    await update({ open_search_in_new_tab: checked });
    toast.success(
      checked
        ? "Searches will now open in a new tab"
        : "Searches will now open in the current tab",
    );
  };

  return (
    <div className="h-fit flex-1 flex flex-col gap-y-8">
      {/* 🌟 1. Header Information */}
      <Typography variant="sm" className="text-muted-foreground">
        Choose the default search engine and search behavior used for web
        queries from your homepage search bar.
      </Typography>

      {/* 🌟 2. Search Behavior */}
      <SettingSection title="Search Behavior">
        <SettingToggleRow
          asCard
          label="Open Search in New Tab"
          description="Open search queries and results in a new tab instead of the current tab."
          checked={openInNewTab}
          onCheckedChange={handleToggleOpenInNewTab}
        />
      </SettingSection>

      {/* 🌟 3. Search Engines Grid */}
      <SettingSection title="Available Search Engines">
        <SearchEnginePicker
          selectedId={currentEngineId}
          onSelect={handleSelectEngine}
          gridClassName="grid-cols-1 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2 gap-3.5"
        />
      </SettingSection>
    </div>
  );
}
