import { Button } from "@aure/ui/button";
import { FolderPenIcon } from 'lucide-react';
import { useState } from 'react';
import type { Routine } from '@/features/bookmarks';
import ManageRoutineModal from './modals/ManageRoutineModal';

interface ManageRoutineProps {
    routine: Routine;
}

export default function ManageRoutine({ routine }: ManageRoutineProps) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button
                onClick={() => setOpen(true)}
                size='icon-sm'
                variant='primary'
                className='opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity duration-200'
                title="Manage websites in this routine"
                aria-label={`Manage websites in ${routine.title}`}
            >
                <FolderPenIcon className='size-4' />
            </Button>

            {open && (
                <ManageRoutineModal
                    open={open}
                    onClose={() => setOpen(false)}
                    routine={routine}
                />
            )}
        </>
    );
}
