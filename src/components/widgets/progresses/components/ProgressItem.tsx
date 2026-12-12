import { ProgressBar } from "@aure/ui/progress-bar";
import { ConfirmDialog } from "@aure/ui/dialog";
import { toast } from "@aure/ui/toast";
import { useState, useMemo } from 'react';
import { useProgresses } from '../hooks/useProgresses';
import type { Progress } from '../types';
import ProgressHeader from './ProgressHeader';
import ProgressMeta from './ProgressMeta';
import ProgressActions from './ProgressActions';

interface ProgressItemProps {
    progress: Progress;
    onView: (progress: Progress) => void;
    onEdit: (progress: Progress) => void;
}

export default function ProgressItem({ progress, onView, onEdit }: ProgressItemProps) {
    const { advanceStep, retreatStep, toggleStep, removeItem, toggleComplete } = useProgresses();
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

    const progressPercentage = useMemo(() => {
        if (progress.steps.length === 0) return progress.completed ? 100 : 0;
        const completedCount = progress.steps.filter(s => s.completed).length;
        return Math.round((completedCount / progress.steps.length) * 100);
    }, [progress.steps, progress.completed]);

    const handleDelete = async () => {
        await removeItem(progress.id);
        toast.success("Progress deleted.");
        setConfirmDeleteOpen(false);
    };

    const accentColor = `var(--accent-${progress.color})`;

    return (
        <>
            <div className="relative z-0 flex flex-col gap-y-3 p-4 rounded-3xl">
                <div aria-hidden="true" className="glass absolute inset-0 -z-10 rounded-[inherit] pointer-events-none" />
                <ProgressHeader
                    title={progress.title}
                    onView={() => onView(progress)}
                    onEdit={() => onEdit(progress)}
                    onDelete={() => setConfirmDeleteOpen(true)}
                />

                <ProgressMeta progress={progress} />

                <ProgressBar
                    value={progressPercentage}
                    fillStyle={{ backgroundColor: accentColor }}
                    showThumb
                />

                <ProgressActions
                    progress={progress}
                    onAdvance={() => advanceStep(progress.id)}
                    onRetreat={() => retreatStep(progress.id)}
                    onToggleComplete={() => toggleComplete(progress.id)}
                    onToggleStep={(stepId) => toggleStep(progress.id, stepId)}
                />
            </div>

            <ConfirmDialog
                open={confirmDeleteOpen}
                onClose={() => setConfirmDeleteOpen(false)}
                title="Delete Progress"
                description={`Are you sure you want to delete "${progress.title}"? This action cannot be undone.`}
                confirmText="Delete"
                cancelText="Cancel"
                onConfirm={handleDelete}
                onCancel={() => setConfirmDeleteOpen(false)}
                confirmVariant="destructive"
            />
        </>
    );
}