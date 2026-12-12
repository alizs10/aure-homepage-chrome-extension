import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { Tabs, TabsList, TabsTab } from "@aure/ui/tabs";
import { PlusIcon } from 'lucide-react';
import { useCounters } from '../hooks/useCounters';
import { counterFilters } from '../constants/filters';
import type { CounterFilter } from '../types';

interface HeaderProps {
    onAdd: () => void;
}

export default function Header({ onAdd }: HeaderProps) {
    const { filter, onFilterChange } = useCounters();

    return (
        <div className="flex-center-between">
            <Typography className='capitalize text-nowrap' variant='14-16-20' weight='semibold' as="h3">
                Counters
            </Typography>

            <Tabs<CounterFilter>
                value={filter}
                onValueChange={onFilterChange}
                size="sm"
                className="w-fit"
            >
                <TabsList
                    rightAction={
                        <Button size='icon-xs' variant='primary' onClick={onAdd} title="Add counter" aria-label="Add counter">
                            <PlusIcon className='size-3.5' />
                        </Button>
                    }
                >
                    {counterFilters.map((f) => (
                        <TabsTab
                            key={f.value}
                            value={f.value}
                            iconOnly={Boolean(f.icon)}
                            title={f.label}
                            aria-label={f.label}
                        >
                            {f.icon ? (
                                f.icon
                            ) : (
                                <Typography variant='xxs' weight='medium'>
                                    {f.label}
                                </Typography>
                            )}
                        </TabsTab>
                    ))}
                </TabsList>
            </Tabs>
        </div>
    );
}