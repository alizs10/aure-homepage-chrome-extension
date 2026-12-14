import { Typography } from "@aure/ui/typography";
import { toast } from "@aure/ui/toast";
import { useHostPermissions } from "@/lib/browser";
import {
  SettingCard,
  SettingSection,
  SettingToggleRow,
} from "@/components/settings/components/shared";
import { HostPermissionsSection } from "@/components/settings/components/tabs-details/privacy-tab-details/HostPermissionsSection";

export function PrivacyAndPermissions({
  enableIpChecker,
  onToggleIpChecker,
}: {
  enableIpChecker?: boolean;
  onToggleIpChecker: (enabled: boolean) => void;
}) {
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

    onToggleIpChecker(checked);
  };

  return (
    <div className="flex flex-col gap-y-8 w-full p-5 sm:p-7">
      {/* 1. Privacy Guarantee */}
      <SettingCard className="gap-y-1">
        <Typography
          variant="sm"
          weight="semibold"
          className="text-success"
        >
          Privacy-First &amp; Completely Local
        </Typography>
        <Typography
          variant="xs"
          className="text-muted-foreground leading-relaxed"
        >
          Aure Homepage does not collect analytics, logs, or telemetry. All
          your bookmarks, notes, widgets, and preferences stay strictly inside
          your local browser.
        </Typography>
      </SettingCard>

      {/* 2. Optional Public IP Checker */}
      <SettingSection title="Network & IP Indicator">
        <SettingToggleRow
          asCard
          label="Enable Public IP Address Checker"
          description="Displays your public IP address and country flag alongside the network status in the top bar. You can turn this on or off anytime."
          checked={enableIpChecker ?? false}
          onCheckedChange={handleToggleIpChecker}
        />
      </SettingSection>

      {/* 3. Optional Host Permissions */}
      <HostPermissionsSection
        hostPermissions={hostPermissions}
        collapsibleItems
      />
    </div>
  );
}
