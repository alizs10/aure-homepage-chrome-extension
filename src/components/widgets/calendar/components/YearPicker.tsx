import { Button } from "@aure/ui/button";
import { Typography } from "@aure/ui/typography";
import { Select } from "@base-ui/react/select";
import { ChevronDownIcon } from "lucide-react";

export interface YearOption {
    label: string;
    value: number;
}

interface YearPickerProps {
    value: number;
    options: readonly YearOption[];
    onValueChange: (year: number) => void;
}

/**
 * Scrollable year selector whose glass rim stays fixed on the outer popup
 * rather than scrolling with the inner options list.
 */
export default function YearPicker({ value, options, onValueChange }: YearPickerProps) {
    return (
        <Select.Root<number>
            modal={false}
            value={value}
            onValueChange={(newValue) => {
                if (newValue !== null) {
                    onValueChange(newValue);
                }
            }}
        >
            <Select.Trigger
                render={
                    <Button
                        title={String(value)}
                        variant="ghost"
                        size="icon-sm"
                        className="active:scale-100! h-full"
                        rightIcon={
                            <Select.Icon className="transition-transform duration-200 data-popup-open:rotate-180">
                                <ChevronDownIcon className="size-4" />
                            </Select.Icon>
                        }
                    />
                }
            />

            <Select.Portal>
                <Select.Positioner
                    side="bottom"
                    align="end"
                    sideOffset={4}
                    alignItemWithTrigger={false}
                    className="z-9999"
                    style={{ zIndex: 9999 }}
                >
                    <Select.Popup
                        className="
                            w-fit
                            min-w-30
                            glass
                            rounded-3xl
                            border-none
                            overflow-hidden
                            data-starting-style:opacity-0 data-starting-style:scale-95
                            data-open:opacity-100 data-open:scale-100
                            transition-[opacity,transform] duration-150 origin-(--transform-origin)
                        "
                    >
                        <Select.List className="max-h-60 overflow-y-auto scrollbar-hide p-1.5 gap-0.5 flex flex-col">
                            {options.map((option) => (
                                <Select.Item
                                    key={option.value}
                                    value={option.value}
                                    render={
                                        <Button
                                            variant={value === option.value ? "primary-active" : "ghost"}
                                            size="sm"
                                            className="h-auto py-1 px-4 gap-x-1 min-w-0 justify-start w-full"
                                        >
                                            <Select.ItemText>
                                                <Typography
                                                    variant="xs"
                                                    weight="medium"
                                                    className="w-full text-start text-nowrap"
                                                >
                                                    {option.label}
                                                </Typography>
                                            </Select.ItemText>
                                        </Button>
                                    }
                                />
                            ))}
                        </Select.List>
                    </Select.Popup>
                </Select.Positioner>
            </Select.Portal>
        </Select.Root>
    );
}
