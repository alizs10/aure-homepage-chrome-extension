import type { ReactNode } from "react";
import { Badge } from "@aure/ui/badge";
import { Typography } from "@aure/ui/typography";
import { cn } from "@/lib/util";

export interface SettingSectionProps {
  title: string;
  description?: string;
  badge?: string;
  action?: ReactNode;
  divided?: boolean;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}

export function SettingSection({
  title,
  description,
  badge,
  action,
  divided = false,
  className,
  contentClassName,
  children,
}: SettingSectionProps) {
  return (
    <section
      className={cn(
        "flex flex-col gap-y-3",
        divided && "gap-y-5 border-b border-border/40 pb-8 last:border-b-0 last:pb-0",
        className,
      )}
    >
      <div className="flex flex-col gap-y-0.5">
        <div className="flex-center-between gap-2 flex-wrap">
          <div className="flex items-center gap-x-2">
            <Typography as="h3" variant="md" weight="semibold">
              {title}
            </Typography>
            {badge && (
              <Badge variant="secondary" size="xs">
                {badge}
              </Badge>
            )}
          </div>
          {action}
        </div>
        {description && (
          <Typography variant="xs" className="text-muted-foreground">
            {description}
          </Typography>
        )}
      </div>

      <div className={cn("flex flex-col gap-y-3", contentClassName)}>
        {children}
      </div>
    </section>
  );
}
