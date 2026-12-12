import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { Tabs, TabsList, TabsTab } from "@aure/ui/tabs";
import { ChartLineIcon, HistoryIcon, SettingsIcon, TimerIcon } from 'lucide-react'
import { useState } from 'react'
import { usePomodoro } from '../hooks/usePomodoro'
import type { PomodoroView } from '../types'
import PomodoroSettingsPopup from './PomodoroSettingsPopup'

export default function Header() {
    // 🌟 Added status to track if the timer is actively running/paused
    const { currentView, setView, session, cyclePosition, status } = usePomodoro()
    const [showSettings, setShowSettings] = useState(false)

    // A cycle is considered "in the middle" if we are not at the very first focus session
    const isInMiddleOfCycle = !(session === 'focus' && cyclePosition === 1);

    // 🌟 Disable settings if the timer is active OR if we are past the first focus session
    const isSettingsDisabled = status !== 'idle' || isInMiddleOfCycle;

    const tabs: { id: PomodoroView; icon: typeof TimerIcon; label: string }[] = [
        { id: 'timer', icon: TimerIcon, label: 'Timer' },
        { id: 'logs', icon: HistoryIcon, label: 'Logs' },
        { id: 'chart', icon: ChartLineIcon, label: 'Chart' },
    ]

    return (
        <>
            <div className="flex-center-between">
                <Typography className='capitalize text-nowrap' variant='14-16-20' weight='semibold' as="h3">
                    Pomodoro
                </Typography>

                <Tabs<PomodoroView>
                    value={currentView}
                    onValueChange={setView}
                    size="sm"
                    className="w-fit"
                >
                    <TabsList
                        rightAction={
                            <Button
                                size="icon-xs"
                                variant="ghost"
                                onClick={() => setShowSettings(true)}
                                title={isSettingsDisabled ? "Reset your cycle to change settings" : "Pomodoro settings"}
                                disabled={isSettingsDisabled}
                            >
                                <SettingsIcon className="size-3.5" />
                            </Button>
                        }
                    >
                        {tabs.map((tab) => (
                            <TabsTab
                                key={tab.id}
                                value={tab.id}
                                iconOnly
                                title={tab.label}
                                aria-label={tab.label}
                            >
                                <tab.icon className='size-3.5' />
                            </TabsTab>
                        ))}
                    </TabsList>
                </Tabs>
            </div>

            <PomodoroSettingsPopup open={showSettings} onClose={() => setShowSettings(false)} />
        </>
    )
}