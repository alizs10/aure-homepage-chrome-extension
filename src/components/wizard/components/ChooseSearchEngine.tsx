import { SearchEnginePicker } from "@/components/common/SearchEnginePicker";
import {
  SettingSection,
  SettingToggleRow,
} from "@/components/settings/components/shared";
import type { SearchEngineId } from "@/types";

export function ChooseSearchEngine({
  value,
  onChange,
  openInNewTab,
  onToggleOpenInNewTab,
}: {
  value?: SearchEngineId | string;
  onChange: (engineId: SearchEngineId) => void;
  openInNewTab?: boolean;
  onToggleOpenInNewTab: (enabled: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-y-8 w-full p-5 sm:p-7">
      <SettingSection title="Search Behavior">
        <SettingToggleRow
          asCard
          label="Open Search in New Tab"
          description="Open search queries and results in a new tab instead of the current tab."
          checked={openInNewTab ?? false}
          onCheckedChange={onToggleOpenInNewTab}
        />
      </SettingSection>

      <SettingSection title="Available Search Engines">
        <SearchEnginePicker selectedId={value} onSelect={onChange} />
      </SettingSection>
    </div>
  );
}
