import { ChevronRightIcon } from 'lucide-react';
import { Typography } from "@aure/ui/typography";
import type { DayLog } from '../../../types';


interface DayListProps {
    days: DayLog[];
    onSelectDay: (dateKey: string) => void;
    formatDuration: (ms: number) => string;
}

export default function DayList({ days, onSelectDay, formatDuration }: DayListProps) {
    return (
        <div className="flex-1 min-h-0 flex flex-col gap-1.5">
            <Typography variant="xs" weight="semibold" className="text-muted-foreground">
                Daily Overview
            </Typography>
            <div className="flex-1 min-h-0 rounded-3xl glass flex flex-col overflow-hidden">
                <div className="flex-1 min-h-0 overflow-y-auto scrollbar-none flex flex-col gap-0 py-1.5 divide-y divide-border/40">
                    {days.map((day) => (
                        <button
                            key={day.dateKey}
                            onClick={() => onSelectDay(day.dateKey)}
                            className="flex items-center justify-between px-3 py-1.5 text-left group/row"
                        >
                            <div className="flex flex-col">
                                <Typography variant="sm" weight="medium">
                                    {day.displayDate}
                                </Typography>
                                <Typography variant="xs" className="text-muted-foreground">
                                    {day.totalSessions} focus session{day.totalSessions !== 1 ? 's' : ''}
                                </Typography>
                            </div>
                            <div className="flex items-center gap-2">
                                <Typography variant="sm" weight="semibold" className="text-primary tabular-nums">
                                    {formatDuration(day.totalFocusTime)}
                                </Typography>
                                <ChevronRightIcon className="size-4 text-muted-foreground group-hover/row:translate-x-0.5 transition-transform" />
                            </div>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}