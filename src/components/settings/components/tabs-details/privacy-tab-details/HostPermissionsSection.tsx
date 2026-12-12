import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@aure/ui/accordion";
import { Badge } from "@aure/ui/badge";
import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { useHostPermissions, type HostPermissionItem } from "@/lib/browser";
import { toast } from "@aure/ui/toast";
import { ShieldIcon, ShieldOffIcon } from "lucide-react";
import { SettingCard, SettingToggleRow } from "../../shared";

export function HostPermissionsSection({
  hostPermissions,
  compactHeader = false,
  collapsibleItems = false,
}: {
  hostPermissions?: ReturnType<typeof useHostPermissions>;
  compactHeader?: boolean;
  collapsibleItems?: boolean;
} = {}) {
  const internalHostPermissions = useHostPermissions();
  const {
    allGranted,
    statusMap,
    isLoading,
    applicableItems,
    requestAll,
    requestItem,
    revokeAll,
    revokeItem,
  } = hostPermissions ?? internalHostPermissions;

  const handleGrantAll = async () => {
    const granted = await requestAll();
    if (granted) {
      toast.success("All host permissions granted!");
    } else {
      toast.info("Permissions request was cancelled or dismissed");
    }
  };

  const handleRevokeAll = async () => {
    const result = await revokeAll();
    if (result.success) {
      toast.info("All host permissions revoked");
    } else if (result.error?.toLowerCase().includes("required")) {
      toast.warning(
        "These permissions were installed as required permissions in Chrome. To make them optional, reload the extension cleanly from chrome://extensions.",
      );
    } else {
      toast.warning("Failed to revoke permissions");
    }
  };

  const handleToggleItem = async (
    item: HostPermissionItem,
    checked: boolean,
  ) => {
    if (checked) {
      const granted = await requestItem(item);
      if (granted) {
        toast.success(`Permission granted for ${item.service}`);
      } else {
        toast.info(`Permission request cancelled for ${item.service}`);
      }
    } else {
      const result = await revokeItem(item);
      if (result.success) {
        toast.info(`Permission revoked for ${item.service}`);
      } else if (result.error?.toLowerCase().includes("required")) {
        toast.warning(
          `${item.service} was installed as a required permission in Chrome and cannot be removed via the app.`,
        );
      } else {
        toast.warning(`Failed to revoke permission for ${item.service}`);
      }
    }
  };

  const grantedCount = applicableItems.filter((item) => statusMap[item.id]).length;

  return (
    <div className="flex flex-col gap-y-2.5">
      {compactHeader ? (
        <Typography
          variant="xs"
          weight="semibold"
          as="h3"
          className="text-muted-foreground uppercase tracking-wider px-1"
        >
          Host Permissions (External Network Access)
        </Typography>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col gap-y-0.5">
            <Typography variant="md" weight="semibold" as="h3">
              Host Permissions (External Network Access)
            </Typography>
            <Typography variant="xs" className="text-muted-foreground">
              External requests are strictly limited to the services listed below
              for optional functionality.
            </Typography>
          </div>
        </div>
      )}

      {/* Notice when permissions are loaded */}
      {!isLoading && (
        <SettingCard className="gap-y-2">
          <div className="flex flex-wrap justify-between items-center w-full gap-2">
            <Typography
              variant="sm"
              weight="semibold"
              className="text-foreground"
            >
              External Permissions Notice
            </Typography>

            {allGranted ? (
              <Button
                size="sm"
                variant="ghost-destructive"
                onClick={handleRevokeAll}
                leftIcon={<ShieldOffIcon className="size-3.5" />}
                className="w-fit shrink-0"
              >
                <Typography variant="xs" weight="medium">
                  Revoke All Permissions
                </Typography>
              </Button>
            ) : (
              <Button
                size="sm"
                variant="primary"
                onClick={handleGrantAll}
                leftIcon={<ShieldIcon className="size-3.5" />}
                className="w-fit shrink-0"
              >
                <Typography variant="xs" weight="medium">
                  Grant All Permissions
                </Typography>
              </Button>
            )}
          </div>
          <Typography variant="xs" className="text-muted-foreground">
            External host permissions are optional. You can click{" "}
            <strong>Grant All Permissions</strong> to authorize them in one
            browser prompt, or toggle each service individually below.
          </Typography>
        </SettingCard>
      )}

      {collapsibleItems ? (
        <Accordion className="w-full">
          <AccordionItem value="host-permission-toggles">
            <AccordionTrigger>
              <div className="flex items-center gap-x-2 flex-wrap">
                <Typography variant="sm" weight="semibold" as="span">
                  Manage Individual Services
                </Typography>
                <Badge variant="secondary" size="xs">
                  {grantedCount}/{applicableItems.length} granted
                </Badge>
              </div>
            </AccordionTrigger>
            <AccordionPanel>
              <div className="flex flex-col divide-y divide-border/40 pt-1">
                {applicableItems.map((item) => (
                  <SettingToggleRow
                    key={item.id}
                    className="py-3 first:pt-1 last:pb-0"
                    label={item.service}
                    description={item.description}
                    meta={
                      <span className="text-xs text-muted-foreground font-mono truncate">
                        {item.displayHost}
                      </span>
                    }
                    checked={statusMap[item.id] ?? false}
                    onCheckedChange={(checked) => handleToggleItem(item, checked)}
                    loading={isLoading}
                  />
                ))}
              </div>
            </AccordionPanel>
          </AccordionItem>
        </Accordion>
      ) : (
        <div className="flex flex-col gap-y-2.5">
          {applicableItems.map((item) => (
            <SettingToggleRow
              key={item.id}
              asCard
              label={item.service}
              description={item.description}
              meta={
                <span className="text-xs text-muted-foreground font-mono truncate">
                  {item.displayHost}
                </span>
              }
              checked={statusMap[item.id] ?? false}
              onCheckedChange={(checked) => handleToggleItem(item, checked)}
              loading={isLoading}
            />
          ))}
        </div>
      )}
    </div>
  );
}
