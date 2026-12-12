import { Typography } from "@aure/ui/typography";

interface TaskStatItemProps {
    name: string;
    sessions: number;
    time: number;
    formatDuration: (ms: number) => string;
}

export default function TaskStatItem({ name, sessions, time, formatDuration }: TaskStatItemProps) {
    return (
        <div className="flex items-center justify-between px-3 py-1.5">
            <Typography variant="sm" weight="medium" className="truncate">
                {name}
            </Typography>
            <div className="flex items-center gap-2 shrink-0">
                <Typography variant="xs" className="text-muted-foreground tabular-nums">
                    {sessions}x
                </Typography>
                <Typography variant="sm" weight="semibold" className="text-primary tabular-nums">
                    {formatDuration(time)}
                </Typography>
            </div>
        </div>
    );
}