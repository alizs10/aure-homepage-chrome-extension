import { Typography } from "@aure/ui/typography";
import { Tabs, TabsList, TabsTab } from "@aure/ui/tabs";

const timeFilters = [
    { id: 7, label: '7D' },
    { id: 30, label: '30D' },
    { id: 90, label: '90D' },
];

interface ChartFiltersProps {
    selectedDays: number;
    onSelectDays: (days: number) => void;
}

export default function ChartFilters({ selectedDays, onSelectDays }: ChartFiltersProps) {
    return (
        <div className="flex-center-between">
            <Typography variant="xs" weight="semibold" className="text-muted-foreground">
                Chart Filter
            </Typography>
            <Tabs<number>
                value={selectedDays}
                onValueChange={onSelectDays}
                size="sm"
                className="w-fit"
            >
                <TabsList>
                    {timeFilters.map(filter => (
                        <TabsTab key={filter.id} value={filter.id}>
                            <Typography variant="12" className='leading-tight'>
                                {filter.label}
                            </Typography>
                        </TabsTab>
                    ))}
                </TabsList>
            </Tabs>
        </div>
    );
}