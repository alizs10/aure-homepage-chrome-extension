import { Typography } from "@aure/ui/typography";
import { Popup } from "@aure/ui/popup";
import { CircleQuestionMarkIcon } from "lucide-react";
import { Button } from "@aure/ui/button";

export default function InfoPopup() {
    return (
        <Popup
            trigger={(props, state) => (
                <Button
                    {...props}
                    variant={state.open ? "primary-active" : "ghost"}
                    size="icon-xs"
                >
                    <CircleQuestionMarkIcon className="size-3.5" />
                </Button>
            )}
            className="py-3 px-4 w-64"
        >
            <div className="flex flex-col gap-2">
                <Typography variant="xs">
                    Start any line with <strong>[]</strong> to create a task.
                </Typography>
                <Typography variant="xs">
                    Press <strong>Shift + Enter</strong> to write multiple lines, combining text and tasks in a single note.
                </Typography>
            </div>
        </Popup>
    );
}