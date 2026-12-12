import { ClockPlusIcon, PauseIcon, PlayIcon, RefreshCwIcon, RotateCcwIcon, Coffee, Target } from 'lucide-react'
import { useState } from 'react'

import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { ProgressBar } from "@aure/ui/progress-bar";
import { usePomodoro } from '../../hooks/usePomodoro'
import { usePomodoroConfirm } from '../../hooks/usePomodoroConfirm'
import CycleIndicator from '../CycleIndicator'
import TaskSelectorModal from '../TaskSelectorModal'

export default function TimerView() {
    const {
        session, status, formattedTime, progress,
        cyclePosition, longBreakInterval,
        start, pause, resume,
        currentTaskId, tasks
    } = usePomodoro()

    const { requestConfirm, confirmDialog } = usePomodoroConfirm()
    const [showTaskSelector, setShowTaskSelector] = useState(false)
    const currentTask = tasks.find(t => t.id === currentTaskId)
    const isInMiddleOfCycle = !(session === 'focus' && cyclePosition === 1);
    const isOvertime = status === 'overtime';

    const getSessionColor = () => {
        if (isOvertime) return 'text-warning';
        switch (session) {
            case 'focus': return 'text-indigo-600 dark:text-indigo-500'
            case 'short-break': return 'text-success'
            case 'long-break': return 'text-warning'
            default: return 'text-indigo-600 dark:text-indigo-500'
        }
    }

    const getProgressFillClass = () => {
        if (isOvertime) return 'bg-warning/60';
        switch (session) {
            case 'focus': return 'bg-primary/40'
            case 'short-break': return 'bg-success/40'
            case 'long-break': return 'bg-warning/40'
            default: return 'bg-primary/40'
        }
    }

    return (
        <>
            <div className="flex-1 flex flex-col items-center justify-center gap-0">
                <Typography className={`capitalize text-nowrap ${getSessionColor()}`} variant="14-16-20" weight="semibold" as="h3">
                    {/* ✅ Dynamically shows "Focus Overtime", "Short Break Overtime", etc. */}
                    {isOvertime ? `${session.replace('-', ' ')} Overtime` : session.replace('-', ' ')}
                </Typography>

                <Typography
                    variant="48-56-72-48-72"
                    weight="bold"
                    className={`tabular-nums tracking-tight leading-tight ${isOvertime ? 'text-warning animate-pulse' : ''}`}
                >
                    {formattedTime}
                </Typography>

                <Button
                    variant='ghost'
                    size='xs'
                    onClick={() => setShowTaskSelector(true)}
                >
                    {currentTask ? (
                        <Typography variant="xxs" weight="medium" className="text-muted-foreground">
                            Task: {currentTask.name}
                        </Typography>
                    ) : (
                        <Typography variant="xxs" weight="medium" className="text-muted-foreground">
                            Select Task
                        </Typography>
                    )}
                </Button>

                <CycleIndicator
                    session={session}
                    cyclePosition={cyclePosition}
                    longBreakInterval={longBreakInterval}
                />

                <div className="mt-6 w-full">
                    <ProgressBar value={progress} fillClassName={getProgressFillClass()} />
                </div>
            </div>

            <div className="flex flex-col gap-3">
                <div className="flex-center gap-x-0.5">
                    {/* {true && ( */}
                    {status === 'idle' && (
                        <>
                            <Button
                                onClick={start}
                                variant="primary"
                                size="sm"
                                className="flex-1"
                                leftIcon={<PlayIcon className="size-4" />}
                                disabled={!currentTaskId}
                                title={!currentTaskId ? "Select a task to start" : "Start session"}
                            >
                                <Typography variant='xs' weight='medium'>
                                    {!currentTaskId ? "Select Task" : "Start"}
                                </Typography>
                            </Button>
                            {isInMiddleOfCycle && !isOvertime && (
                                <Button
                                    onClick={() => requestConfirm('reset-cycle')}
                                    variant="ghost"
                                    size="sm"
                                    className="text-xs text-muted-foreground"
                                    leftIcon={<RefreshCwIcon className="size-3.5" />}
                                >
                                    <Typography variant='xs' weight='medium'>
                                        Reset Cycle
                                    </Typography>
                                </Button>
                            )}
                        </>
                    )}

                    {/* {true && ( */}
                    {status === 'running' && (
                        <>
                            <Button onClick={pause} variant="warning" size="sm" className="flex-1" leftIcon={<PauseIcon className="size-4" />}>
                                <Typography variant='xs' weight='medium'>
                                    Pause
                                </Typography>
                            </Button>
                            <Button
                                onClick={() => requestConfirm('complete-early')}
                                variant="ghost"
                                size="sm"
                                leftIcon={session === 'focus' ? <Coffee className="size-4" /> : <Target className="size-4" />}
                            >
                                <Typography className='text-nowrap' variant='xs' weight='medium'>
                                    {session === 'focus' ? 'Take a break' : 'Back to work'}
                                </Typography>
                            </Button>
                            <Button className='h-full' onClick={() => requestConfirm('reset-session')} variant="ghost" size="icon-sm" title="Reset current session">
                                <RotateCcwIcon className="size-4" />
                            </Button>
                        </>
                    )}

                    {/* {true && ( */}
                    {status === 'paused' && (
                        <>
                            <Button onClick={resume} variant="primary" size="sm" className="flex-1" leftIcon={<PlayIcon className="size-4" />}>
                                <Typography variant='xs' weight='medium'>
                                    Resume
                                </Typography>
                            </Button>
                            <Button
                                onClick={() => requestConfirm('complete-early')}
                                variant="ghost"
                                size="sm"
                                leftIcon={session === 'focus' ? <Coffee className="size-4" /> : <Target className="size-4" />}
                            >
                                <Typography className='text-nowrap' variant='xs' weight='medium'>
                                    {session === 'focus' ? 'Take a break' : 'Back to work'}
                                </Typography>
                            </Button>
                            <Button className='h-full' onClick={() => requestConfirm('reset-session')} variant="ghost" size="icon-sm" title="Reset current session">
                                <RotateCcwIcon className="size-4" />
                            </Button>
                        </>
                    )}

                    {/* {true && ( */}
                    {isOvertime && (
                        <>
                            <Button
                                onClick={() => requestConfirm('include-overtime')}
                                variant="primary"
                                size="sm"
                                className="flex-1"
                                leftIcon={<ClockPlusIcon className="size-4" />}
                            >
                                <Typography variant='xs' weight='medium'>
                                    Add time {formattedTime}
                                </Typography>
                            </Button>
                            <Button
                                onClick={() => requestConfirm('skip-overtime')}
                                variant="ghost"
                                size="sm"
                                leftIcon={<Coffee className="size-4" />}
                            >
                                <Typography variant='xs' weight='medium'>
                                    {session === 'focus' ? 'Break' : 'Focus'}
                                </Typography>
                            </Button>
                        </>
                    )}
                </div>
            </div>

            <TaskSelectorModal open={showTaskSelector} onClose={() => setShowTaskSelector(false)} />

            {confirmDialog}
        </>
    )
}