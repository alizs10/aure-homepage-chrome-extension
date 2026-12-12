import { Typography } from "@aure/ui/typography";
import { cn } from '@/lib/util';

interface StatBlockProps {
    label: string;
    count: number;
    duration: number;
    color: string;
    formatDuration: (ms: number) => string;
}

export default function StatBlock({ label, count, duration, color, formatDuration }: StatBlockProps) {
    return (
        <div className="flex-1 flex flex-col gap-1 p-3 rounded-3xl glass">
            <Typography variant="xs" weight="medium" className={cn(color, "uppercase tracking-wide")}>
                {label}
            </Typography>
            <Typography variant="sm" weight="semibold" className="text-foreground tabular-nums">
                {formatDuration(duration)}
            </Typography>
            <Typography variant="xxs" className="text-muted-foreground tabular-nums">
                {count} session{count !== 1 ? 's' : ''}
            </Typography>
        </div>
    );
}