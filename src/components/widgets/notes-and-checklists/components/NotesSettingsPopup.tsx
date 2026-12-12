import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { Popup } from "@aure/ui/popup";
import { Toggle } from "@aure/ui/toggle";
import { SettingsIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useNotesAndChecklists } from "../hooks/useNotesAndChecklists";
import CleanupModal from "./CleanupModal";

export default function NotesSettingsPopup() {
    const { showChecked, setShowChecked } = useNotesAndChecklists();
    const [isCleanupOpen, setIsCleanupOpen] = useState(false);
    const [isPopupOpen, setIsPopupOpen] = useState(false);

    const handleCleanupClick = () => {
        setIsPopupOpen(false); // 🌟 Close the popup
        setIsCleanupOpen(true); // Open the modal
    };

    return (
        <>
            <Popup
                open={isPopupOpen}
                onOpenChange={setIsPopupOpen}
                trigger={(props) => (
                    <Button
                        {...props}
                        variant={isPopupOpen ? "primary-active" : "ghost"}
                        size="icon-xs"
                        aria-label="Notes settings"
                        title="Settings"
                    >
                        <SettingsIcon className="size-3.5" />
                    </Button>
                )}
                className="py-3 px-4 min-w-56"
            >
                <div className="flex flex-col gap-y-2.5">
                    <Typography
                        variant="sm"
                        weight="medium"
                        className="border-b border-border/40 pb-1.5"
                    >
                        Settings
                    </Typography>

                    <div
                        className="flex items-center justify-between gap-3 py-0.5 cursor-pointer select-none"
                        onClick={() => setShowChecked(!showChecked)}
                    >
                        <Typography variant="xs" weight="medium">
                            Show Checked Tasks
                        </Typography>
                        <div onClick={(e) => e.stopPropagation()}>
                            <Toggle
                                checked={showChecked}
                                onCheckedChange={setShowChecked}
                                size="sm"
                            />
                        </div>
                    </div>

                    <div className="border-t border-border/40 pt-2">
                        <Button
                            variant="ghost-destructive"
                            size="sm"
                            className="w-full justify-start"
                            leftIcon={<Trash2Icon className="size-3.5" />}
                            onClick={handleCleanupClick}
                        >
                            <Typography variant="xs" weight="medium">
                                Cleanup Data
                            </Typography>
                        </Button>
                    </div>
                </div>
            </Popup>

            {/* Rendered outside to survive Popup unmounting */}
            <CleanupModal open={isCleanupOpen} onClose={() => setIsCleanupOpen(false)} />
        </>
    );
}