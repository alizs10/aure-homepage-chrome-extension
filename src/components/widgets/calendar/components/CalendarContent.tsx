import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { Tabs, TabsList } from "@aure/ui/tabs";
import { addMonths, format, getYear, setYear, subMonths } from 'date-fns';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { useMemo } from 'react';
import { DayPicker } from 'react-day-picker';
import DayButton from '../DayButton';
import { useCalendar } from '../hooks/useCalendar';
import AttachedNote from './AttachedNote';
import NewCalendarNote from './NewCalendarNote';
import YearPicker from './YearPicker';

export default function CalendarContent() {
    const { today, isTodaySelected, selectedDay, selectSelectedDay, month, selectMonth, getNoteForDay } = useCalendar();

    // Generate 81 years (40 past, current, 40 future)
    const years = useMemo(() => {
        const current = getYear(today);
        return Array.from({ length: 81 }, (_, i) => ({
            label: String(current - 40 + i),
            value: current - 40 + i,
        }));
    }, [today]);

    const hasAttachedNote = useMemo(() => {
        if (!selectedDay) return false;
        return getNoteForDay(selectedDay);
    }, [selectedDay, getNoteForDay]);

    return (
        <div className="h-full rounded-3xl glass flex flex-col gap-y-4 p-5">
            <div className="flex-center-between">
                <Typography className='capitalize text-nowrap' variant='14-16-20' weight='semibold' as="h3">
                    Calendar
                </Typography>

                {((!isTodaySelected && selectedDay) || (selectedDay && !hasAttachedNote)) && (
                    <Tabs size="sm" className="w-fit">
                        <TabsList
                            className="gap-0"
                            rightAction={
                                <div className="flex-row-center gap-x-1">
                                    {(!isTodaySelected && selectedDay) && (
                                        <Button
                                            size="xs"
                                            variant='ghost'
                                            onClick={() => {
                                                selectSelectedDay(today);
                                                selectMonth(today);
                                            }}
                                        >
                                            <Typography variant="xs" weight="medium">
                                                Today
                                            </Typography>
                                        </Button>
                                    )}
                                    {(selectedDay && !hasAttachedNote) && (
                                        <NewCalendarNote />
                                    )}
                                </div>
                            }
                        >
                            {null}
                        </TabsList>
                    </Tabs>
                )}
            </div>

            <div className="flex-1 min-h-0 w-full">
                <div className="flex items-center justify-between mb-4">
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => selectMonth(subMonths(month, 1))}
                    >
                        <ChevronLeftIcon className="size-4" />
                    </Button>

                    <div className="flex-row-center gap-x-1 h-8">
                        {/* Full month and year displayed as plain typography */}
                        <Typography
                            as="span"
                            variant="sm"
                            weight="medium"
                        >
                            {format(month, "MMMM yyyy")}
                        </Typography>

                        {/* Icon-only dropdown trigger seamlessly attached to the typography */}
                        <YearPicker
                            value={getYear(month)}
                            options={years}
                            onValueChange={(year) => selectMonth(setYear(month, year))}
                        />
                    </div>

                    <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => selectMonth(addMonths(month, 1))}
                    >
                        <ChevronRightIcon className="size-4" />
                    </Button>
                </div>

                <DayPicker
                    month={month}
                    onMonthChange={selectMonth}
                    hideNavigation
                    mode="single"
                    selected={selectedDay}
                    onSelect={selectSelectedDay}
                    components={{ DayButton }}
                    className="text-sm"
                    classNames={{
                        root: "w-full",
                        months: "w-full",
                        month: "w-full space-y-4",
                        month_caption: "hidden",
                        caption_label: "text-lg font-semibold",
                        nav: "flex items-center gap-2",
                        weekdays: "grid grid-cols-7",
                        weekday: "flex justify-center text-xs font-medium text-muted-foreground uppercase",
                        month_grid: "w-full border-separate",
                        week: "grid grid-cols-7",
                        day: "flex justify-center",
                    }}
                />
            </div>

            <AttachedNote />
        </div>
    );
}