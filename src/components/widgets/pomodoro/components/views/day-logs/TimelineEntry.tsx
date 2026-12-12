import { Target, Coffee, Moon } from 'lucide-react';

import { Typography } from "@aure/ui/typography";
import { cn } from '@/lib/util';
import type { PomodoroHistoryEntry, PomodoroSession } from '../../../types';

const getSessionTextColor = (type: PomodoroSession) => {
    switch (type) {
        case 'focus': return 'text-indigo-600 dark:text-indigo-500';
        case 'short-break': return 'text-success';
        case 'long-break': return 'text-warning';
    }
};

const getSessionBgColor = (type: PomodoroSession) => {
    switch (type) {
        case 'focus': return 'text-indigo-600 dark:text-indigo-500';
        case 'short-break': return 'text-success';
        case 'long-break': return 'text-warning';
    }
};

// const getSessionLabel = (type: PomodoroSession) => {
//     switch (type) {
//         case 'focus': return 'Focus';
//         case 'short-break': return 'Short Break';
//         case 'long-break': return 'Long Break';
//     }
// };

const SessionIcon = ({ type }: { type: PomodoroSession }) => {
    const iconClass = "size-4";
    switch (type) {
        case 'focus': return <Target className={iconClass} />;
        case 'short-break': return <Coffee className={iconClass} />;
        case 'long-break': return <Moon className={iconClass} />;
    }
};

interface TimelineEntryProps {
    log: PomodoroHistoryEntry;
    formatDuration: (ms: number) => string;
}

export default function TimelineEntry({ log, formatDuration }: TimelineEntryProps) {
    const formatTime = (timestamp: number) => {
        return new Date(timestamp).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    };

    return (
        <div className="flex items-center gap-3 py-1.5 px-3">
            {/* Session Icon */}
            <div className={cn("flex-center size-5 rounded-xl shrink-0", getSessionBgColor(log.type))}>
                <SessionIcon type={log.type} />
            </div>

            {/* Text Content */}
            <div className="flex-1 min-w-0 flex flex-col">
                <div className="flex items-center gap-2">
                    <Typography variant="xs" weight="medium" className="truncate text-foreground">
                        {log.taskName || 'Focus Session'}
                    </Typography>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                    {/* <Typography variant="xxs" weight="medium" className={`overflow-hidden line-clamp-1 text-ellipsis ${getSessionTextColor(log.type)}`}>
                        {getSessionLabel(log.type)}
                    </Typography>
                    <span className="text-muted-foreground text-[10px]">•</span> */}
                    <Typography variant="xxs" className="text-muted-foreground tabular-nums overflow-hidden line-clamp-1 text-ellipsis">
                        {formatTime(log.startedAt)} - {formatTime(log.completedAt)}
                    </Typography>
                </div>
            </div>

            {/* Duration */}
            <div className="shrink-0 pl-2 flex flex-col items-end">
                <Typography variant="12-16-16-14-16" weight="bold" className={cn("tabular-nums", getSessionTextColor(log.type))}>
                    {formatDuration(log.duration)}
                </Typography>
            </div>
        </div>
    );
}