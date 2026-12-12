import { useState } from 'react';
import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { Popup } from "@aure/ui/popup";
import { EyeIcon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from 'lucide-react';

interface ProgressHeaderProps {
    title: string;
    onView: () => void;
    onEdit: () => void;
    onDelete: () => void;
}

export default function ProgressHeader({ title, onView, onEdit, onDelete }: ProgressHeaderProps) {
    const [isOpen, setIsOpen] = useState(false);

    const handleView = () => {
        setIsOpen(false);
        onView();
    };

    const handleEdit = () => {
        setIsOpen(false);
        onEdit();
    };

    const handleDelete = () => {
        setIsOpen(false);
        onDelete();
    };

    return (
        <div className="flex justify-between items-start gap-x-2">
            <Typography variant="sm" weight="semibold" className="truncate flex-1 min-w-0">
                {title}
            </Typography>

            <Popup
                open={isOpen}
                onOpenChange={setIsOpen}
                side="bottom"
                align="end"
                sideOffset={4}
                className="min-w-32 p-1"
                trigger={(triggerProps) => (
                    <Button
                        size="icon-xs"
                        variant="ghost"
                        {...triggerProps}
                    >
                        <MoreHorizontalIcon className="size-4" />
                    </Button>
                )}
            >
                <div className="flex flex-col w-full space-y-0.5">
                    <Button
                        variant="ghost"
                        size="sm"
                        className="justify-start w-full"
                        leftIcon={<EyeIcon className="size-4" />}
                        onClick={handleView}
                    >
                        <Typography variant="xs" weight="medium">View</Typography>
                    </Button>
                    <Button
                        variant="ghost-warning"
                        size="sm"
                        className="justify-start w-full"
                        leftIcon={<PencilIcon className="size-4" />}
                        onClick={handleEdit}
                    >
                        <Typography variant="xs" weight="medium">Edit</Typography>
                    </Button>
                    <Button
                        variant="ghost-destructive"
                        size="sm"
                        className="justify-start w-full"
                        leftIcon={<Trash2Icon className="size-4" />}
                        onClick={handleDelete}
                    >
                        <Typography variant="xs" weight="medium">Delete</Typography>
                    </Button>
                </div>
            </Popup>
        </div>
    );
}