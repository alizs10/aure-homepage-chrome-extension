import { Typography } from "@aure/ui/typography";
import { ModalHeader } from "@aure/ui/modal";
import { ModalWrapper } from "@aure/ui/modal";
import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from "@aure/ui/toast";
import { Button } from "@aure/ui/button";
import { TextInput } from "@aure/ui/text-input";
import { useCalendar } from '../hooks/useCalendar';
import { calendarNoteSchema, type CalendarNoteFormValues } from '../validation/note-schema';

interface CalendarNoteModalProps {
    open: boolean;
    onClose: () => void;
    init_value?: string;
    note_id?: number;
}

export default function CalendarNoteModal({ open, onClose, init_value = '', note_id }: CalendarNoteModalProps) {
    const { addItem, updateItem, selectedDay } = useCalendar();

    const editing = !!note_id

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isValid, isSubmitting },
    } = useForm<CalendarNoteFormValues>({
        resolver: zodResolver(calendarNoteSchema),
        defaultValues: { note: init_value },
        mode: 'onChange', // validates on change for immediate feedback
    });

    // Reset form when modal opens
    useEffect(() => {
        if (open && !editing) {
            reset({ note: '' });
        }
    }, [open, reset, editing]);

    function onSubmit(data: CalendarNoteFormValues) {

        if (!selectedDay) return;

        const formattedSelectedDay = format(selectedDay, "MMMM dd")

        if (editing) {
            updateItem(note_id, data.note)
            toast.success("Calendar note updated!")
        } else {
            addItem(data.note, selectedDay)
            toast.success("Note attached for " + formattedSelectedDay)
        }
        reset({ note: '' });
        onClose();
    }

    return (
        <ModalWrapper open={open} onClose={onClose}>
            <div className="rounded-3xl glass flex flex-col w-full max-h-[80vh] overflow-hidden">
                <div className="flex-1 min-h-0 p-3 md:p-5 flex flex-col gap-4 overflow-y-scroll scrollbar-none">
                <ModalHeader title="New Calendar Note" onClose={onClose} />

                <Typography variant="sm">
                    Note for {format(selectedDay!, "MMMM dd")}
                </Typography>

                <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
                    <TextInput
                        {...register('note')}
                        placeholder="Your note..."
                        className="px-4 py-1 text-sm placeholder:text-sm"
                        error={errors.note?.message} // passes error message to the custom TextInput
                    />

                    <Button
                        type="submit"
                        disabled={!isValid || isSubmitting}
                        variant="primary-active"
                        size="sm"
                    >
                        <Typography variant="sm">
                            {editing ? "Update Note" : "Save Note"}
                        </Typography>
                    </Button>
                </form>
                </div>
            </div>
        </ModalWrapper>
    );
}