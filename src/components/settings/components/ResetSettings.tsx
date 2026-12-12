import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { ConfirmDialog } from "@aure/ui/dialog";
import { SYNC_STORAGE_KEYS } from '@/constants/storage_keys';
import { getSyncStatus, type SyncStatus } from '@/lib/sync';
import { useSettingsStore } from '@/stores';
import { RotateCcwIcon } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import browser from 'webextension-polyfill';
import { toast } from "@aure/ui/toast";

export default function ResetSettings({ compact = false }: { compact?: boolean } = {}) {
    const { clear } = useSettingsStore();
    const [dialogOpen, setDialogOpen] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);

    useEffect(() => {
        let isMounted = true;

        void getSyncStatus().then((st) => {
            if (isMounted) setIsSyncing(st.state === 'syncing');
        });

        const storageApi =
            typeof browser !== 'undefined' && browser.storage
                ? browser.storage
                : typeof chrome !== 'undefined'
                    ? chrome.storage
                    : null;

        if (!storageApi?.onChanged) {
            return () => {
                isMounted = false;
            };
        }

        const listener = (
            changes: Record<string, { newValue?: unknown }>,
            areaName: string
        ) => {
            if (areaName !== 'local' || !isMounted) return;
            const nextStatus = changes[SYNC_STORAGE_KEYS.syncStatus]?.newValue as
                | SyncStatus
                | undefined;
            if (nextStatus) {
                setIsSyncing(nextStatus.state === 'syncing');
            }
        };

        storageApi.onChanged.addListener(listener);
        return () => {
            isMounted = false;
            storageApi.onChanged.removeListener(listener);
        };
    }, []);

    const handleRemove = useCallback(async () => {
        if (isSyncing) return;

        // 1. Wipe DB and Storage
        await clear();

        // 2. Show success message
        toast.info("Settings have been reset successfully");
        setDialogOpen(false);

        // 3. Soft reload the page to reset all in-memory Zustand stores
        window.location.reload();
    }, [clear, isSyncing]);

    return (
        <>
            <Button
                onClick={() => setDialogOpen(true)}
                disabled={isSyncing}
                className={compact ? "justify-center!" : "w-full justify-start!"}
                variant="destructive"
                size={compact ? "sm" : "md"}
                leftIcon={<RotateCcwIcon className={compact ? "size-4 min-w-4" : "size-5 min-w-5"} />}
                title={isSyncing ? "Wait for sync to finish before resetting" : undefined}
                aria-label="Reset Settings"
            >
                <Typography
                    className="text-start truncate"
                    variant={compact ? "xs" : "sm"}
                >
                    {compact ? "Reset" : "Reset Settings"}
                </Typography>
            </Button>

            {/* 🎉 Clean, flat, and highly readable props! */}
            <ConfirmDialog
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                title="Reset all settings?"
                description="This action will permanently delete all your settings and preferences. This cannot be undone."
                cancelText="Cancel"
                confirmText="Reset settings"
                confirmVariant="destructive"
                onCancel={() => setDialogOpen(false)}
                onConfirm={handleRemove}
            />
        </>
    );
}
