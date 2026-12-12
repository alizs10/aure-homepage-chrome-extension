import { Typography } from "@aure/ui/typography";
import { HostPermissionsSection } from "@/components/settings/components/tabs-details/privacy-tab-details/HostPermissionsSection";
import { Toggle } from "@aure/ui/toggle";

export function PrivacyAndPermissions({
  enableIpChecker,
  onToggleIpChecker,
}: {
  enableIpChecker?: boolean;
  onToggleIpChecker: (enabled: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-y-7 w-full p-5 sm:p-7">
      {/* 1. Privacy Guarantee */}
      <div className="flex flex-col gap-y-2.5">
        <Typography
          variant="xs"
          weight="semibold"
          as="h3"
          className="text-muted-foreground uppercase tracking-wider px-1"
        >
          Privacy Guarantee
        </Typography>

        <div className="relative z-0 p-3.5 md:p-4 rounded-3xl flex flex-col gap-y-1">
          <div aria-hidden="true" className="glass absolute inset-0 -z-10 rounded-[inherit] pointer-events-none" />
          <Typography
            variant="sm"
            weight="semibold"
            className="text-success"
          >
            Privacy-First & Completely Local
          </Typography>
          <Typography
            variant="xs"
            className="text-muted-foreground leading-relaxed"
          >
            Aure Homepage does not collect analytics, logs, or telemetry. All
            your bookmarks, notes, widgets, and preferences stay strictly inside
            your local browser.
          </Typography>
        </div>
      </div>

      {/* 2. Optional Host Permissions */}
      <HostPermissionsSection compactHeader />

      {/* 3. Optional Public IP Checker */}
      <div className="flex flex-col gap-y-2.5">
        <Typography
          variant="xs"
          weight="semibold"
          as="h3"
          className="text-muted-foreground uppercase tracking-wider px-1"
        >
          Network & IP Indicator
        </Typography>

        <div className="relative z-0 p-3.5 md:p-4 rounded-3xl flex flex-col gap-y-1">
          <div aria-hidden="true" className="glass absolute inset-0 -z-10 rounded-[inherit] pointer-events-none" />
          <div className="flex-center-between gap-x-4">
            <Typography variant="sm" weight="semibold">
              Public IP Address Indicator
            </Typography>

            <Toggle
              checked={enableIpChecker ?? false}
              onCheckedChange={onToggleIpChecker}
              size="md"
            />
          </div>

          <Typography variant="xs" className="text-muted-foreground">
            Displays your public IP address and country flag alongside the
            network status in the top bar. You can turn this on or off anytime.
          </Typography>
        </div>
      </div>
    </div>
  );
}
