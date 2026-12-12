import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { DownloadIcon, ExternalLinkIcon } from "lucide-react";
import { SettingModal } from "../shared";

interface VersionInfo {
    latestVersion: string;
    minimumSupportedVersion: string;
    releaseDate: string;
    downloadUrl: string;
    releasePage: string;
    notes: string[];
}

interface UpdateAvailableModalProps {
    open: boolean;
    onClose: () => void;
    currentVersion: string;
    latest: VersionInfo;
}

export default function UpdateAvailableModal({
    open,
    onClose,
    currentVersion,
    latest,
}: UpdateAvailableModalProps) {
    function downloadUpdate() {
        window.open(latest.downloadUrl, "_blank");
    }

    function openReleasePage() {
        window.open(latest.releasePage, "_blank");
    }

    return (
        <SettingModal
            open={open}
            onClose={onClose}
            title="Update Available"
            bodyClassName="gap-5"
        >
                <div className="flex flex-col gap-1">
                    <Typography
                        variant="md"
                        weight="medium"
                    >
                        New version available
                    </Typography>

                    <Typography
                        variant="xs"
                        className="text-muted-foreground"
                    >
                        {currentVersion} → {latest.latestVersion}
                    </Typography>

                    <Typography
                        variant="xs"
                        className="text-muted-foreground"
                    >
                        Released on {latest.releaseDate}
                    </Typography>
                </div>

                <div className="space-y-2">
                    <Typography
                        variant="sm"
                        weight="semibold"
                    >
                        What's new
                    </Typography>

                    <ul className="list-disc pl-5 space-y-1">
                        {latest.notes.map((note, index) => (
                            <li key={index}>
                                <Typography variant="xs">
                                    {note}
                                </Typography>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="flex flex-col gap-2">
                    <Button
                        variant="primary"
                        onClick={downloadUpdate}
                        className="w-full"
                    >
                        <DownloadIcon size={16} />
                        <Typography variant="sm">
                            Download Update
                        </Typography>
                    </Button>

                    <Button
                        variant="success"
                        onClick={openReleasePage}
                        className="w-full"
                    >
                        <ExternalLinkIcon size={16} />
                        <Typography variant="sm">
                            View Release Page
                        </Typography>
                    </Button>
                </div>
        </SettingModal>
    );
}