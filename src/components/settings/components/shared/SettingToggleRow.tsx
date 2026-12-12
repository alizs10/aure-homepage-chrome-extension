import type { ReactNode } from "react";
import { Skeleton } from "@aure/ui/skeleton";
import { Toggle } from "@aure/ui/toggle";
import { Typography } from "@aure/ui/typography";
import { cn } from "@/lib/util";
import { SettingCard } from "./SettingCard";

export interface SettingToggleRowProps {
  label: string;
  description?: string;
  meta?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  loading?: boolean;
  asCard?: boolean;
  className?: string;
}

export function SettingToggleRow({
  label,
  description,
  meta,
  checked,
  onCheckedChange,
  disabled,
  loading = false,
  asCard = false,
  className,
}: SettingToggleRowProps) {
  const control = (
    <div className="shrink-0 flex items-center">
      {loading ? (
        <Skeleton className="w-12 h-7 rounded-full" />
      ) : (
        <Toggle
          checked={checked}
          onCheckedChange={onCheckedChange}
          disabled={disabled}
          size="sm"
        />
      )}
    </div>
  );

  const content = (
    <>
      <div className="flex items-center justify-between gap-x-4">
        <div className="flex-row-center gap-x-2 flex-wrap min-w-0">
          <Typography variant="sm" weight={asCard ? "semibold" : "medium"}>
            {label}
          </Typography>
          {meta}
        </div>
        {control}
      </div>
      {description && (
        <Typography variant="xs" className="text-muted-foreground">
          {description}
        </Typography>
      )}
    </>
  );

  if (asCard) {
    return (
      <SettingCard className={cn("gap-y-2", className)}>
        {content}
      </SettingCard>
    );
  }

  return (
    <div className={cn("flex flex-col gap-y-1.5", className)}>
      {content}
    </div>
  );
}
