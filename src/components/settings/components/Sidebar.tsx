import { Typography } from "@aure/ui/typography";
import { SettingsIcon } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@aure/ui/button";
import { TABS } from "../constants/tabs";
import ResetSettings from "./ResetSettings";

export default function Sidebar() {
  const [searchParams, setSearchParams] = useSearchParams();

  // 🌟 Read from URL, default to 'preferences'
  const activeTab = searchParams.get("tab") || "preferences";

  const setActiveTab = (tabId: string) => {
    setSearchParams({ tab: tabId }, { replace: true });
  };

  return (
    <div
      className="w-full md:col-span-1 shrink-0 md:flex-1 md:min-h-0 rounded-3xl glass flex flex-col overflow-hidden"
    >
      <div className="flex-1 min-h-0 flex flex-col md:overflow-y-auto scrollbar-none">
        <div className="flex-center-between gap-x-2 z-10 rounded-t-3xl px-4 py-3 md:py-5 md:px-8">
          <div className="flex-row-center gap-x-2">
            <SettingsIcon className="size-5 md:size-6 shrink-0" />
            <Typography
              as="h2"
              className="capitalize"
              variant="md"
              weight="semibold"
            >
              Settings
            </Typography>
          </div>

          <div className="md:hidden">
            <ResetSettings compact />
          </div>
        </div>

        <ul className="flex flex-row md:flex-col gap-2 px-4 pb-3 md:px-5 md:mt-1 md:mb-6 md:pb-0 overflow-x-auto md:overflow-x-visible scrollbar-none">
          {TABS.map((tab) => (
            <li key={tab.id} className="shrink-0 md:shrink">
              <Button
                size="md"
                variant={activeTab === tab.id ? "primary-active" : "ghost"}
                className="w-auto md:w-full justify-start!"
                leftIcon={tab?.Icon && <tab.Icon className="size-4 md:size-5 min-w-4 md:min-w-5" />}
                onClick={() => setActiveTab(tab.id)}
              >
                <Typography
                  className="text-start truncate"
                  variant="sm"
                >
                  {tab.label}
                </Typography>
              </Button>
            </li>
          ))}
        </ul>

        <div className="hidden md:block mt-auto w-full p-3 md:p-5">
          <ResetSettings />
        </div>
      </div>
    </div>
  );
}
