import { cn } from "@/lib/util";
import { Badge } from "@aure/ui/badge";
import { ConfirmDialog } from "@aure/ui/dialog";
import { ModalHeader, ModalWrapper } from "@aure/ui/modal";
import { toast } from "@aure/ui/toast";
import { Typography } from "@aure/ui/typography";
import {
    AlertTriangleIcon,
    CheckCheckIcon,
    FileTextIcon,
    ListTodoIcon
} from 'lucide-react';
import { useState } from 'react';
import { useNotesAndChecklists } from '../hooks/useNotesAndChecklists';

type CleanupType = 'completed' | 'tasks' | 'notes' | 'all';

interface CleanupModalProps {
    open: boolean;
    onClose: () => void;
}

const VARIANT_STYLES = {
    primary: {
        card: "hover:bg-primary/10 hover:border-primary/30",
        iconWrap: "bg-primary/12 text-primary",
        badge: "default" as const,
    },
    warning: {
        card: "hover:bg-warning/10 hover:border-warning/30",
        iconWrap: "bg-warning/12 text-warning",
        badge: "warning" as const,
    },
    destructive: {
        card: "hover:bg-destructive/10 hover:border-destructive/30",
        iconWrap: "bg-destructive/12 text-destructive",
        badge: "destructive" as const,
    },
};

function pluralize(count: number, singular: string, plural: string) {
    return `${count} ${count === 1 ? singular : plural}`;
}

export default function CleanupModal({ open, onClose }: CleanupModalProps) {
    const { cleanup, cleanupCounts } = useNotesAndChecklists();
    const [confirmAction, setConfirmAction] = useState<CleanupType | null>(null);

    const handleConfirm = () => {
        if (!confirmAction) return;

        cleanup(confirmAction);
        const messages: Record<CleanupType, string> = {
            completed: 'Completed tasks cleared!',
            tasks: 'All tasks cleared!',
            notes: 'All notes cleared!',
            all: 'All data wiped!',
        };
        toast.success(messages[confirmAction]);
        setConfirmAction(null);
        onClose();
    };

    const options = [
        {
            type: 'completed' as CleanupType,
            title: 'Clear Completed Tasks',
            description: 'Removes all checked tasks from your lists.',
            confirmText: 'Clear Completed',
            confirmDescription: `This will permanently remove ${pluralize(cleanupCounts.completed, 'completed task', 'completed tasks')}. This action cannot be undone.`,
            icon: CheckCheckIcon,
            variant: 'primary' as const,
            count: cleanupCounts.completed,
            countLabel: pluralize(cleanupCounts.completed, 'task', 'tasks'),
        },
        {
            type: 'tasks' as CleanupType,
            title: 'Clear All Tasks',
            description: 'Removes all tasks, keeping only text notes.',
            confirmText: 'Clear Tasks',
            confirmDescription: `This will permanently remove ${pluralize(cleanupCounts.tasks, 'task', 'tasks')}, keeping your text notes. This action cannot be undone.`,
            icon: ListTodoIcon,
            variant: 'warning' as const,
            count: cleanupCounts.tasks,
            countLabel: pluralize(cleanupCounts.tasks, 'task', 'tasks'),
        },
        {
            type: 'notes' as CleanupType,
            title: 'Clear All Notes',
            description: 'Removes all text notes, keeping only tasks.',
            confirmText: 'Clear Notes',
            confirmDescription: `This will permanently remove ${pluralize(cleanupCounts.notes, 'note', 'notes')}, keeping your tasks. This action cannot be undone.`,
            icon: FileTextIcon,
            variant: 'warning' as const,
            count: cleanupCounts.notes,
            countLabel: pluralize(cleanupCounts.notes, 'note', 'notes'),
        },
        {
            type: 'all' as CleanupType,
            title: 'Wipe Everything',
            description: 'Deletes all notes and tasks permanently.',
            confirmText: 'Wipe Everything',
            confirmDescription: `This will permanently delete all ${pluralize(cleanupCounts.all, 'entry', 'entries')} (notes and tasks). This action cannot be undone.`,
            icon: AlertTriangleIcon,
            variant: 'destructive' as const,
            count: cleanupCounts.all,
            countLabel: pluralize(cleanupCounts.all, 'entry', 'entries'),
        },
    ];

    const selectedOption = options.find((o) => o.type === confirmAction);

    return (
        <>
            <ModalWrapper open={open} onClose={onClose}>
                <div className="rounded-3xl glass p-4 md:p-5 flex flex-col w-full gap-4">
                    <div className="flex flex-col gap-1">
                        <ModalHeader title="Cleanup Data" onClose={onClose} />
                        <Typography variant="xs" className="text-muted-foreground">
                            Choose what you want to remove. You&apos;ll be asked to confirm first.
                        </Typography>
                    </div>

                    <div className="flex flex-col gap-2">
                        {options.map((option) => {
                            const isDisabled = option.count === 0;
                            const styles = VARIANT_STYLES[option.variant];
                            const Icon = option.icon;

                            return (
                                <button
                                    key={option.type}
                                    type="button"
                                    disabled={isDisabled}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setConfirmAction(option.type);
                                    }}
                                    className={cn(
                                        "group w-full rounded-3xl glass p-3 text-left",
                                        "flex items-center gap-3 transition-all duration-150",
                                        isDisabled
                                            ? "opacity-45 cursor-not-allowed"
                                            : cn("cursor-pointer", styles.card)
                                    )}
                                >
                                    <div
                                        className={cn(
                                            "size-9 rounded-full flex-center shrink-0 transition-transform duration-150",
                                            isDisabled ? "bg-muted/40 text-muted-foreground" : styles.iconWrap
                                        )}
                                    >
                                        <Icon className="size-4" />
                                    </div>

                                    <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <Typography variant="sm" weight="medium">
                                                {option.title}
                                            </Typography>
                                            <Badge
                                                variant={isDisabled ? "secondary" : styles.badge}
                                                size="xs"
                                            >
                                                {option.countLabel}
                                            </Badge>
                                        </div>
                                        <Typography variant="xs" className="text-muted-foreground">
                                            {option.description}
                                        </Typography>
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {cleanupCounts.all === 0 && (
                        <Typography variant="xs" className="text-muted-foreground text-center pb-1">
                            Nothing to clean up right now.
                        </Typography>
                    )}
                </div>
            </ModalWrapper>

            {selectedOption && (
                <ConfirmDialog
                    open={!!confirmAction}
                    onClose={() => setConfirmAction(null)}
                    title={selectedOption.title}
                    description={selectedOption.confirmDescription}
                    confirmText={selectedOption.confirmText}
                    cancelText="Cancel"
                    onConfirm={handleConfirm}
                    onCancel={() => setConfirmAction(null)}
                    confirmVariant={selectedOption.variant}
                    confirmIcon={<selectedOption.icon className="size-4" />}
                />
            )}
        </>
    );
}