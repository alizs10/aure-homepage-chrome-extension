import { Typography } from "@aure/ui/typography";
import { fetchIpInfo } from "@/components/features/network-status/ip.service";
import { useHostPermissions } from "@/lib/browser";
import { useSettingsStore } from "@/stores";
import { toast } from "@aure/ui/toast";
import {
  BellIcon,
  BookmarkIcon,
  DatabaseIcon,
  GlobeIcon,
  HistoryIcon,
  KeyRoundIcon,
  TimerIcon,
} from "lucide-react";
import { SettingCard, SettingSection, SettingToggleRow } from "../../shared";
import { HostPermissionsSection } from "./HostPermissionsSection";

const EXTENSION_PERMISSIONS = [
  {
    name: "storage",
    title: "Local Storage",
    Icon: DatabaseIcon,
    description:
      "Saves your personalized settings, bookmarks, notes, widgets, and themes locally inside your browser.",
  },
  {
    name: "topSites",
    title: "Top Sites",
    Icon: GlobeIcon,
    description:
      "Retrieves your most-visited websites to display them in the homepage Top Sites section.",
  },
  {
    name: "notifications",
    title: "Notifications",
    Icon: BellIcon,
    description:
      "Displays notifications when your Pomodoro sessions or reminders finish.",
  },
  {
    name: "alarms",
    title: "Alarms & Timers",
    Icon: TimerIcon,
    description:
      "Keeps Pomodoro intervals and scheduled reminders accurate in the background.",
  },
  {
    name: "history",
    title: "Browsing History",
    Icon: HistoryIcon,
    description:
      "Powers quick search suggestions and history navigation directly from the search bar.",
  },
  {
    name: "favicon",
    title: "Website Favicons",
    Icon: BookmarkIcon,
    description:
      "Loads website icons for your bookmarks, folders, and top sites.",
  },
  {
    name: "identity",
    title: "OAuth Identity",
    Icon: KeyRoundIcon,
    description:
      "Used strictly when you choose to connect Google Drive Sync via OAuth; never used otherwise.",
  },
];

export default function PrivacyTabDetails() {
  const { settings, update } = useSettingsStore();
  const isIpCheckerEnabled = settings?.enable_ip_checker ?? false;

  const hostPermissions = useHostPermissions();
  const { statusMap, applicableItems, requestItem } = hostPermissions;

  const handleToggleIpChecker = async (checked: boolean) => {
    if (checked) {
      const ipItem = applicableItems.find((item) => item.id === "ip-checker");
      if (ipItem && !statusMap[ipItem.id]) {
        const granted = await requestItem(ipItem);
        if (!granted) {
          toast.warning(
            "IP checker requires permission to query GeoJS & ipwho.is",
          );
          return;
        }
      }
    }

    await update({ enable_ip_checker: checked });
    if (checked) {
      toast.success("IP checker enabled");
      // Warm up cache in background if connected
      if (navigator.onLine) {
        fetchIpInfo(false);
      }
    } else {
      toast.info("IP checker disabled");
    }
  };

  return (
    <div className="h-fit flex-1 flex flex-col gap-y-8">
      {/* 🌟 1. Privacy Guarantee */}
      <SettingCard className="gap-y-1">
        <Typography
          variant="sm"
          weight="semibold"
          className="text-success"
        >
          Privacy-First &amp; Completely Local
        </Typography>
        <Typography variant="xs" className="text-muted-foreground">
          Aure Homepage does not contain third-party trackers, telemetry, or
          analytics. Your notes, bookmarks, settings, and personal habits remain
          entirely within your local browser storage.
        </Typography>
      </SettingCard>

      {/* 🌟 2. Feature Setting: IP Checker */}
      <SettingSection title="Network & IP Indicator">
        <SettingToggleRow
          asCard
          label="Enable Public IP Address Checker"
          description="Displays your public IP address and country flag alongside the network status in the header. Default is off."
          checked={isIpCheckerEnabled}
          onCheckedChange={handleToggleIpChecker}
        />
      </SettingSection>

      {/* 🌟 3. Extension Permissions Details */}
      <SettingSection
        title="Extension Permissions"
        description="Aure Homepage requests only the essential browser permissions needed to operate its features locally."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {EXTENSION_PERMISSIONS.map((perm) => (
            <SettingCard key={perm.name} className="gap-y-1.5">
              <div className="flex-row-center gap-x-2">
                <perm.Icon className="size-4 text-primary shrink-0" />
                <Typography variant="sm" weight="semibold">
                  {perm.title}
                </Typography>
              </div>
              <Typography variant="xs" className="text-muted-foreground">
                {perm.description}
              </Typography>
            </SettingCard>
          ))}
        </div>
      </SettingSection>

      {/* 🌟 4. Host Permissions Details */}
      <HostPermissionsSection hostPermissions={hostPermissions} collapsibleItems />
    </div>
  );
}
