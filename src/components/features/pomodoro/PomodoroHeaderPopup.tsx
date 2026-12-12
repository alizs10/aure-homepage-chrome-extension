import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { ProgressBar } from "@aure/ui/progress-bar";
import { usePomodoro } from '@/components/widgets/pomodoro/hooks/usePomodoro';
import { usePomodoroConfirm } from '@/components/widgets/pomodoro/hooks/usePomodoroConfirm';
import type { PomodoroConfirmAction } from '@/components/widgets/pomodoro/types';
import {
    PauseIcon,
    PlayIcon,
    RotateCcwIcon,
    Coffee,
    Target,
    ClockPlusIcon,
    ArrowRightIcon,
} from 'lucide-react';

interface PomodoroHeaderPopupProps {
    onGoToPomodoro: () => void;
    onClose: () => void;
    onRequestConfirm?: (action: PomodoroConfirmAction) => void;
}

export default function PomodoroHeaderPopup({ onGoToPomodoro, onClose, onRequestConfirm }: PomodoroHeaderPopupProps) {
    const {
        session,
        status,
        formattedTime,
        progress,
        pause,
        resume,
        currentTaskName,
    } = usePomodoro();

    const internalConfirm = usePomodoroConfirm({
        onConfirmed: onClose,
    });

    const handleAction = (action: PomodoroConfirmAction) => {
        if (onRequestConfirm) {
            onRequestConfirm(action);
        } else {
            internalConfirm.requestConfirm(action);
        }
    };

    const isOvertime = status === 'overtime';

    const getSessionLabel = () => {
        if (isOvertime) return `${session.replace('-', ' ')} Overtime`;
        return session.replace('-', ' ');
    };

    const getSessionColor = () => {
        if (isOvertime) return 'text-warning';
        switch (session) {
            case 'focus': return 'text-indigo-600 dark:text-indigo-500';
            case 'short-break': return 'text-success';
            case 'long-break': return 'text-warning';
            default: return 'text-indigo-600 dark:text-indigo-500';
        }
    };

    const getProgressFillClass = () => {
        if (isOvertime) return 'bg-warning/60';
        switch (session) {
            case 'focus': return 'bg-primary/40';
            case 'short-break': return 'bg-success/40';
            case 'long-break': return 'bg-warning/40';
            default: return 'bg-primary/40';
        }
    };

    return (
        <div className="relative z-0 w-[min(300px,calc(100vw-2rem))] flex flex-col rounded-3xl overflow-hidden">
            <div aria-hidden="true" className="glass absolute inset-0 -z-10 rounded-[inherit] pointer-events-none" />
            {/* Header Section */}
            <div className="px-4 py-3">
                <div className="flex items-center justify-between">
                    <Typography
                        variant="sm"
                        weight="semibold"
                        className={`capitalize ${getSessionColor()}`}
                    >
                        {getSessionLabel()}
                    </Typography>
                    <Typography
                        variant="lg"
                        weight="bold"
                        className={`tabular-nums ${getSessionColor()} ${isOvertime ? 'animate-pulse' : ''}`}
                    >
                        {formattedTime}
                    </Typography>
                </div>

                {currentTaskName && (
                    <Typography variant="xs" className="text-muted-foreground mt-1 truncate">
                        {currentTaskName}
                    </Typography>
                )}

                <div className="mt-2">
                    <ProgressBar value={progress} fillClassName={getProgressFillClass()} />
                </div>
            </div>

            <div className="border-t border-border/40 mx-3" />

            {/* Actions Section */}
            <div className="p-3 flex flex-col gap-2">
                {status === 'running' && (
                    <div className="flex gap-2">
                        <Button
                            onClick={() => { pause(); onClose(); }}
                            variant="warning"
                            size="sm"
                            className="flex-1"
                            leftIcon={<PauseIcon className="size-4" />}
                        >
                            <Typography variant="xs" weight="medium">Pause</Typography>
                        </Button>
                        <Button
                            onClick={() => handleAction('reset-session')}
                            variant="ghost"
                            size="sm"
                            leftIcon={<RotateCcwIcon className="size-4" />}
                        >
                            <Typography variant="xs" weight="medium">Reset</Typography>
                        </Button>
                    </div>
                )}

                {status === 'paused' && (
                    <div className="flex gap-2">
                        <Button
                            onClick={() => { resume(); onClose(); }}
                            variant="primary"
                            size="sm"
                            className="flex-1"
                            leftIcon={<PlayIcon className="size-4" />}
                        >
                            <Typography variant="xs" weight="medium">Resume</Typography>
                        </Button>
                        <Button
                            onClick={() => handleAction('reset-session')}
                            variant="ghost"
                            size="sm"
                            leftIcon={<RotateCcwIcon className="size-4" />}
                        >
                            <Typography variant="xs" weight="medium">Reset</Typography>
                        </Button>
                    </div>
                )}

                {(status === 'running' || status === 'paused') && (
                    <Button
                        onClick={() => handleAction('complete-early')}
                        variant="ghost"
                        size="sm"
                        className="w-full"
                        leftIcon={session === 'focus' ? <Coffee className="size-4" /> : <Target className="size-4" />}
                    >
                        <Typography variant="xs" weight="medium">
                            {session === 'focus' ? 'Take a break' : 'Back to work'}
                        </Typography>
                    </Button>
                )}

                {isOvertime && (
                    <div className="flex gap-2">
                        <Button
                            onClick={() => handleAction('include-overtime')}
                            variant="primary"
                            size="sm"
                            className="flex-1"
                            leftIcon={<ClockPlusIcon className="size-4" />}
                        >
                            <Typography variant="xs" weight="medium">
                                Add {formattedTime}
                            </Typography>
                        </Button>
                        <Button
                            onClick={() => handleAction('skip-overtime')}
                            variant="ghost"
                            size="sm"
                            leftIcon={session === 'focus' ? <Coffee className="size-4" /> : <Target className="size-4" />}
                        >
                            <Typography variant="xs" weight="medium">
                                {session === 'focus' ? 'Break' : 'Focus'}
                            </Typography>
                        </Button>
                    </div>
                )}
            </div>

            <div className="border-t border-border/40 mx-3" />

            {/* Navigation */}
            <div className="px-3 py-2">
                <Button
                    onClick={onGoToPomodoro}
                    variant="ghost"
                    size="sm"
                    className="w-full"
                    rightIcon={
                        <ArrowRightIcon className="size-4 text-muted-foreground" />
                    }
                >
                    <Typography variant="xs" weight="medium">
                        Go to Pomodoro
                    </Typography>
                </Button>
            </div>

            {!onRequestConfirm && internalConfirm.confirmDialog}
        </div>
    );
}