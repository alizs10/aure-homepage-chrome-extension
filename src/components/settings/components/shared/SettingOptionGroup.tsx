import type { ReactNode } from "react";
import { Button } from "@aure/ui/button";
import { Typography } from "@aure/ui/typography";
import { cn } from "@/lib/util";

export interface SettingOption<T extends string> {
  value: T;
  label: string;
  swatch?: string;
}

export interface SettingOptionGroupProps<T extends string> {
  title: string;
  options: readonly SettingOption<T>[];
  value: T;
  onChange: (value: T) => void;
  leadingOption?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function SettingOptionGroup<T extends string>({
  title,
  options,
  value,
  onChange,
  leadingOption,
  children,
  className,
}: SettingOptionGroupProps<T>) {
  return (
    <div className={cn("flex flex-col gap-y-2", className)}>
      <Typography as="h4" variant="sm" weight="semibold">
        {title}
      </Typography>

      <div className="flex flex-wrap gap-2">
        {leadingOption}
        {options.map((option) => (
          <Button
            key={option.value}
            size="sm"
            variant={value === option.value ? "primary-active" : "primary"}
            onClick={() => onChange(option.value)}
            leftIcon={
              option.swatch ? (
                <div
                  style={{ background: option.swatch }}
                  className="size-3.5 md:size-4 rounded-full border border-border/50"
                />
              ) : undefined
            }
          >
            <Typography variant="xs" weight="medium">
              {option.label}
            </Typography>
          </Button>
        ))}
      </div>

      {children}
    </div>
  );
}
