import { ChartNoAxesColumnIcon } from "lucide-react";
import { useNotesAndChecklists } from "../hooks/useNotesAndChecklists";
import { Popup } from "@aure/ui/popup";
import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { ProgressBar } from "@aure/ui/progress-bar";

export default function NotesStatsPopup() {
    const { notesCount, itemsCount, checkedItemsCount } = useNotesAndChecklists();

    const progress = itemsCount > 0 ? (checkedItemsCount / itemsCount) * 100 : 0;
    const remaining = itemsCount - checkedItemsCount;

    return (
        <Popup
            trigger={(props, state) => (
                <Button
                    {...props}
                    variant={state.open ? "primary-active" : "ghost"}
                    size="icon-xs"
                >
                    <ChartNoAxesColumnIcon className="size-3.5" />
                </Button>
            )}
            className="py-3 px-4 min-w-40"
        >
            <div className="flex flex-col gap-y-3">
                <Typography
                    variant="sm"
                    weight="medium"
                    className="border-b border-border/40 pb-1"
                >
                    Stats
                </Typography>

                <ul className="flex flex-col gap-y-1">
                    <li>
                        <Typography variant="xs">
                            Notes: <span className="font-semibold">{notesCount}</span>
                        </Typography>
                    </li>

                    <li>
                        <Typography variant="xs">
                            Tasks: <span className="font-semibold">{itemsCount}</span>
                        </Typography>
                    </li>

                    <li>
                        <Typography variant="xs">
                            Checked: <span className="font-semibold">{checkedItemsCount}</span>
                        </Typography>
                    </li>

                    <li>
                        <Typography variant="xs">
                            Remaining: <span className="font-semibold">{remaining}</span>
                        </Typography>
                    </li>
                </ul>

                {itemsCount > 0 && (
                    <div className="pt-2 mt-1 border-t border-border/40">
                        <Typography
                            variant="xs"
                            weight="medium"
                            className="mb-1.5"
                        >
                            Completion
                        </Typography>

                        <ProgressBar
                            value={progress}
                            size="sm"
                            showThumb
                        />
                    </div>
                )}
            </div>
        </Popup>
    );
}