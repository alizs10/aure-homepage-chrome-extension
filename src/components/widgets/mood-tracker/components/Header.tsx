import { Typography } from "@aure/ui/typography";
import { Dropdown } from "@aure/ui/dropdown";
import { Tabs, TabsList, TabsTab } from "@aure/ui/tabs";
import { ChartLineIcon, FilterIcon, Grid2X2Icon } from 'lucide-react'
import { useMoodTracker } from '../hooks/useMoodTracker'
import { filters } from '../types'

export default function Header() {

    const { showChart, setShowChart, filter, onFilterChange, } = useMoodTracker()
    const currentFilter = filter || filters[0].value;

    return (
        <div className="flex-center-between">
            <Typography className='capitalize text-nowrap' variant='14-16-20' weight='semibold' as="h3">
                Mood Tracker
            </Typography>


            <Tabs<"grid" | "chart">
                value={showChart ? "chart" : "grid"}
                onValueChange={(value) => setShowChart(value === "chart")}
                size="sm"
                className="w-fit"
            >
                <TabsList
                    rightAction={
                        <Dropdown
                            hideLabel
                            icon={<FilterIcon className='size-3.5' />}
                            value={currentFilter}
                            options={filters}
                            onValueChange={(newValue) => {
                                onFilterChange(newValue);
                            }}
                            triggerVariant='ghost'
                            triggerClassName="[--button-height:var(--aure-button-height-xs)] [--edge-icon:var(--aure-button-icon-edge-xs)] [--button-icon-size:var(--aure-button-icon-size-xs)]"
                        />
                    }
                >
                    <TabsTab value="grid" iconOnly title="Grid view" aria-label="Grid view">
                        <Grid2X2Icon className='size-3.5' />
                    </TabsTab>
                    <TabsTab value="chart" iconOnly title="Chart view" aria-label="Chart view">
                        <ChartLineIcon className='size-3.5' />
                    </TabsTab>
                </TabsList>
            </Tabs>

        </div>
    )
}
