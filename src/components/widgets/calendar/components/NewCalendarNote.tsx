import { CalendarPlusIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from "@aure/ui/button";
import CalendarNoteModal from '../modals/CalendarNoteModal';

export default function NewCalendarNote() {

    const [open, setOpen] = useState(false);


    function toggle() {
        setOpen((prev) => !prev);
    }

    return (
        <>
            <Button
                size="icon-xs"
                variant="ghost"
                onClick={toggle}
            >
                <CalendarPlusIcon className="size-3.5" />

            </Button>



            {open && (<CalendarNoteModal open={open} onClose={toggle} />)}

        </>
    )
}
