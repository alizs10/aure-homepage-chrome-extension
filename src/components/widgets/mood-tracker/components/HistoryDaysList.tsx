import { useMemo } from "react";
import { useMoodTracker } from "../hooks/useMoodTracker";
import { eachDayOfInterval, format, startOfWeek, endOfWeek, subDays, parseISO } from "date-fns";
import MoodSquare from "./MoodSquare";
import EmptySquare from "./EmptySquare";

export default function HistoryDaysList() {
    const { data, filter, todayStr } = useMoodTracker();

    // Generate the exact chronological days we want to display
    const displayDays = useMemo(() => {
        // 🌟 FIX: Use dynamic current date
        const now = parseISO(todayStr);

        if (filter === 'thisWeek') {
            return eachDayOfInterval({
                start: startOfWeek(now, { weekStartsOn: 1 }),
                end: endOfWeek(now, { weekStartsOn: 1 })
            });
        }
        return eachDayOfInterval({
            start: subDays(now, 29),
            end: now
        });
    }, [filter, todayStr]);

    // Create a Map for O(1) lookup to avoid nested loops
    const dataMap = useMemo(() => {
        const map = new Map<string, typeof data[0]>();
        data.forEach(item => {
            const existing = map.get(item.date);
            if (!existing) {
                map.set(item.date, item);
                return;
            }
            const existingTime = existing.updatedAt ?? existing.createdAt ?? existing.id;
            const itemTime = item.updatedAt ?? item.createdAt ?? item.id;
            if (itemTime >= existingTime) {
                map.set(item.date, item);
            }
        });
        return map;
    }, [data]);

    return (
        <div className={`grid ${filter === "thisWeek" ? "grid-cols-7 grid-rows-1" : "grid-cols-10 grid-rows-3"} flex-1 min-h-0 rounded-xl overflow-clip gap-0.5`}>
            {displayDays.map((day) => {
                const dateStr = format(day, 'yyyy-MM-dd');
                const history = dataMap.get(dateStr);
                const isFuture = dateStr > todayStr;

                if (history) {
                    return <MoodSquare key={history.id} moodDayItem={history} />;
                }
                // Empty placeholder is now rendered in its correct chronological position and allows logging mood
                return (
                    <EmptySquare
                        key={dateStr}
                        date={day}
                        isFuture={isFuture}
                    />
                );
            })}
        </div>
    );
}