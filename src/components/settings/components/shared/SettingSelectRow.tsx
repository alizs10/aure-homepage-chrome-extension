import { Dropdown, type DropdownOption } from "@aure/ui/dropdown";
import { Typography } from "@aure/ui/typography";
import { cn } from "@/lib/util";

export interface SettingSelectRowProps<T extends string | number> {
  label: string;
  description?: string;
  value: T;
  options: readonly DropdownOption<T>[];
  onValueChange: (value: T) => void;
  className?: string;
}

export function SettingSelectRow<T extends string | number>({
  label,
  description,
  value,
  options,
  onValueChange,
  className,
}: SettingSelectRowProps<T>) {
  return (
    <div className={cn("flex flex-col gap-y-1.5", className)}>
      <div className="flex items-center justify-between gap-x-4">
        <Typography variant="sm" weight="medium" className="min-w-0">
          {label}
        </Typography>

        <div className="shrink-0">
          <Dropdown value={value} options={options} onValueChange={onValueChange} />
        </div>
      </div>

      {description && (
        <Typography variant="xs" className="text-muted-foreground">
          {description}
        </Typography>
      )}
    </div>
  );
}
