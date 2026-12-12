import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { ModalHeader } from "@aure/ui/modal";
import { ModalWrapper } from "@aure/ui/modal";
import { TextInput } from "@aure/ui/text-input";
import { Toggle } from "@aure/ui/toggle";
import { ColorPicker } from "@aure/ui/color-picker";
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useCounters } from '../hooks/useCounters';
import { toast } from "@aure/ui/toast";
import type { Counter, CounterColor, CounterType } from '../types';
import { accentOptions } from '@/types/settings';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { useMemo } from 'react';
import { counterSchema, type CounterFormValues } from '../validation/counter-schema';
import { useTheme } from '@/hooks/useTheme';
import { useCurrentDateString } from '@/hooks/useCurrentDateString';

interface CounterModalProps {
    open: boolean;
    onClose: () => void;
    counter: Counter | null;
}

export default function CounterModal({ open, onClose, counter }: CounterModalProps) {
    const { addItem, updateItem } = useCounters();
    const { resolvedTheme } = useTheme();
    const todayStr = useCurrentDateString();
    const isEditing = !!counter;

    const colorOptions = useMemo(() =>
        accentOptions.map(opt => ({
            id: opt.id,
            label: opt.label,
            style: { backgroundColor: resolvedTheme === 'dark' ? opt.dark : opt.light },
            foreground: resolvedTheme === 'dark' ? opt.foreground.dark : opt.foreground.light,
        })),
        [resolvedTheme]);

    const { register, handleSubmit, control, watch, setValue, getValues, formState: { errors } } = useForm<CounterFormValues>({
        resolver: zodResolver(counterSchema),
        defaultValues: {
            name: counter?.name || "",
            type: counter?.type || "count_up",
            color: counter?.color || "default",
            startDate: counter?.startDate || (counter?.type === 'count_down' ? "" : todayStr),
            endDate: counter?.endDate || "",
            isRecurring: counter?.isRecurring || false,
            intervalDays: counter?.intervalDays || undefined,
        }
    });

    const watchType = watch("type");
    const watchIsRecurring = watch("isRecurring");
    const watchStartDate = watch("startDate");
    const watchEndDate = watch("endDate");

    const minIntervalDays = useMemo(() => {
        if (!watchEndDate) return 1;
        const startStr = watchStartDate?.trim() ? watchStartDate : todayStr;
        const diff = differenceInCalendarDays(parseISO(watchEndDate), parseISO(startStr));
        return diff > 0 ? diff : 1;
    }, [watchEndDate, watchStartDate, todayStr]);

    const onSubmit = async (data: CounterFormValues) => {
        const resolvedStartDate = (data.type === 'count_down' && (!data.startDate || data.startDate.trim() === ''))
            ? todayStr
            : (data.startDate || todayStr);

        const payload = {
            name: data.name,
            type: data.type as CounterType,
            color: data.color as CounterColor,
            startDate: resolvedStartDate,
            endDate: data.type === 'count_down' ? data.endDate : undefined,
            isRecurring: data.type === 'count_down' ? data.isRecurring : false,
            intervalDays: data.type === 'count_down' && data.isRecurring ? data.intervalDays : undefined,
        };

        if (isEditing && counter) {
            await updateItem(counter.id, payload);
            toast.success("Counter updated!");
        } else {
            await addItem(payload);
            toast.success("Counter added!");
        }
        onClose();
    };

    return (
        <ModalWrapper open={open} onClose={onClose}>
            <div className="relative z-0 rounded-3xl flex flex-col w-full max-h-[80vh] overflow-hidden">
                <div aria-hidden="true" className="glass absolute inset-0 -z-10 rounded-[inherit] pointer-events-none" />
                <div className="flex-1 min-h-0 p-3 md:p-5 flex flex-col gap-4 overflow-y-auto scrollbar-none">
                <ModalHeader title={isEditing ? "Edit Counter" : "New Counter"} onClose={onClose} />

                <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-y-4">
                    <div className="flex flex-col gap-y-1.5">
                        <Typography variant="xs" weight="medium">Name</Typography>
                        <TextInput
                            {...register("name")}
                            placeholder="e.g., Days since last workout"
                            error={errors.name?.message as string}
                        />
                    </div>

                    <div className="flex flex-col gap-y-1.5">
                        <Typography variant="xs" weight="medium">Type</Typography>
                        <Controller
                            name="type"
                            control={control}
                            render={({ field }) => (
                                <div className="flex gap-x-1 p-1 glass rounded-3xl">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={field.value === 'count_up' ? 'primary-active' : 'ghost'}
                                        onClick={() => {
                                            field.onChange('count_up');
                                            if (!isEditing && !getValues("startDate")) {
                                                setValue("startDate", todayStr);
                                            }
                                        }}
                                        className="flex-1"
                                    >
                                        Count Up
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={field.value === 'count_down' ? 'primary-active' : 'ghost'}
                                        onClick={() => {
                                            field.onChange('count_down');
                                            if (!isEditing && getValues("startDate") === todayStr) {
                                                setValue("startDate", "");
                                            }
                                        }}
                                        className="flex-1"
                                    >
                                        Count Down
                                    </Button>
                                </div>
                            )}
                        />
                    </div>

                    {/* 🌟 Count Up: Needs explicit Start Date */}
                    {watchType === 'count_up' && (
                        <div className="flex flex-col gap-y-1.5">
                            <Typography variant="xs" weight="medium">Start Date</Typography>
                            <TextInput
                                type="date"
                                {...register("startDate")}
                                error={errors.startDate?.message as string}
                            />
                        </div>
                    )}

                    {/* 🌟 Count Down: Optional Start Date & Required End Date */}
                    {watchType === 'count_down' && (
                        <>
                            <div className="flex flex-col gap-y-1.5">
                                <Typography variant="xs" weight="medium">Start Date (Optional)</Typography>
                                <TextInput
                                    type="date"
                                    {...register("startDate")}
                                    error={errors.startDate?.message as string}
                                />
                            </div>

                            <div className="flex flex-col gap-y-1.5">
                                <Typography variant="xs" weight="medium">End Date</Typography>
                                <TextInput
                                    type="date"
                                    {...register("endDate")}
                                    error={errors.endDate?.message as string}
                                />
                            </div>
                        </>
                    )}

                    {watchType === 'count_down' && (
                        <div className="relative z-0 flex flex-col gap-y-3 p-3 rounded-3xl">
                            <div aria-hidden="true" className="glass absolute inset-0 -z-10 rounded-[inherit] pointer-events-none" />
                            <div className="flex-center-between">
                                <Typography variant="sm">Recurring?</Typography>
                                <Controller
                                    name="isRecurring"
                                    control={control}
                                    render={({ field }) => (
                                        <Toggle
                                            checked={field.value}
                                            onCheckedChange={field.onChange}
                                            size="sm"
                                        />
                                    )}
                                />
                            </div>

                            {watchIsRecurring && (
                                <div className="flex flex-col gap-y-1">
                                    <Typography variant="xxs" weight="medium" className="text-muted-foreground">
                                        Repeat every (days)
                                    </Typography>
                                    <TextInput
                                        type="text"
                                        inputMode="numeric"
                                        pattern="[0-9]*"
                                        {...register("intervalDays", {
                                            setValueAs: (v) => v === "" || v === undefined ? undefined : Number(v)
                                        })}
                                        placeholder={String(minIntervalDays)}
                                        className="placeholder:text-muted-foreground"
                                        error={errors.intervalDays?.message as string}
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex flex-col gap-y-1.5">
                        <Typography variant="xs" weight="medium">Color</Typography>
                        <Controller
                            name="color"
                            control={control}
                            render={({ field }) => (
                                <ColorPicker
                                    options={colorOptions}
                                    selectedId={field.value}
                                    onSelect={field.onChange}
                                />
                            )}
                        />
                    </div>

                    <div className="flex justify-end gap-x-2 mt-2">
                        <Button type="button" variant="ghost" onClick={onClose}>
                            Cancel
                        </Button>
                        <Button type="submit" variant="primary">
                            {isEditing ? "Save" : "Create"}
                        </Button>
                    </div>
                </form>
                </div>
            </div>
        </ModalWrapper>
    );
}