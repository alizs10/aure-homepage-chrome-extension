import { useState } from "react";
import { RefreshCwIcon } from "lucide-react";
import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import AnimatedHeaderFeature from "@/components/features/AnimatedHeaderFeature";
import UpdateAvailableModal from "@/components/settings/components/modals/UpdateAvailableModal";
import { useUpdateChecker } from "@/hooks/useUpdateChecker";
import { isVersionHigher } from "@/lib/version";

export default function HeaderUpdateChecker() {
    const { hasUpdate, updateInfo, currentVersion } = useUpdateChecker(true);
    const [isModalOpen, setIsModalOpen] = useState(false);

    const isUpdateAvailable =
        hasUpdate &&
        Boolean(updateInfo) &&
        Boolean(updateInfo?.latestVersion && isVersionHigher(updateInfo.latestVersion, currentVersion));

    const canShow = Boolean(isUpdateAvailable && updateInfo);

    return (
        <>
            <AnimatedHeaderFeature show={canShow}>
                <Button
                    variant="ghost"
                    size="xs"
                    className="gap-x-1 hidden sm:flex"
                    onClick={() => setIsModalOpen(true)}
                >
                    <RefreshCwIcon className="size-3.5 text-success" />
                    <Typography variant="12" weight="medium" className="text-success text-nowrap">
                        Update available
                    </Typography>
                </Button>
            </AnimatedHeaderFeature>
            {canShow && updateInfo && (
                <UpdateAvailableModal
                    open={isModalOpen}
                    onClose={() => setIsModalOpen(false)}
                    currentVersion={currentVersion}
                    latest={updateInfo}
                />
            )}
        </>
    );
}