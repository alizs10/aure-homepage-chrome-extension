import { useCounters } from "../hooks/useCounters";
import CounterItem from "./CounterItem";
import type { Counter } from "../types";
import { Typography } from "@aure/ui/typography";

interface CounterListProps {
    onSelect: (counter: Counter) => void;
}

export default function CounterList({ onSelect }: CounterListProps) {
    const { data, loading } = useCounters();

    if (loading) {
        return <div className="flex-1 min-h-0 flex-center">Loading...</div>;
    }

    if (data.length === 0) {
        return (
            <div className="flex-1 min-h-0 flex-center flex-col gap-y-2">
                <Typography variant="sm" className="text-muted-foreground">
                    No counters yet.
                </Typography>
                <Typography variant="xs" className="text-muted-foreground">
                    Click + to add one.
                </Typography>
            </div>
        );
    }

    return (
        // 🎯 Changed to grid grid-cols-2
        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-hide grid grid-cols-2 gap-1 px-4 -mx-4 py-3 -my-3">
            {data.map((counter) => (
                <CounterItem key={counter.id} counter={counter} onClick={() => onSelect(counter)} />
            ))}
        </div>
    );
}