import { Typography } from "@aure/ui/typography";
import { Button, type ButtonVariant } from "@aure/ui/button";
import { ConfirmDialog } from "@aure/ui/dialog";
import { exportUserData, importUserData, mergeUserData } from "@/lib/backup";
import { reloadAllStoresAfterSync } from "@/lib/sync/reload";
import { useSettingsStore } from "@/stores";
import { DownloadIcon, UploadIcon, Loader2, CheckCircle2, XCircle, GitMergeIcon } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { SettingCard, SettingSection } from "./shared";

type ImportStatus = 'idle' | 'loading' | 'success' | 'error';

export default function DataBackup({
    showExport = true,
    triggerOnly = false,
    importLabel = "Import Data",
    importButtonVariant,
    importButtonSize = "sm",
    importButtonClassName,
    importLabelWeight,
}: {
    showExport?: boolean;
    triggerOnly?: boolean;
    importLabel?: string;
    importButtonVariant?: ButtonVariant;
    importButtonSize?: "sm" | "md";
    importButtonClassName?: string;
    importLabelWeight?: "normal" | "medium" | "semibold" | "bold";
} = {}) {
    const username = useSettingsStore(s => s.settings?.name)
    const fileInputRef = useRef<HTMLInputElement>(null);
    const importModeRef = useRef<'replace' | 'merge'>('replace');
    const [importStatus, setImportStatus] = useState<ImportStatus>('idle');
    const [errorMessage, setErrorMessage] = useState<string>("");
    const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);

    const handleExport = async () => {
        try {
            await exportUserData(username);
        } catch (error) {
            console.error("Export failed:", error);
        }
    };

    const handleImportClick = useCallback((mode: 'replace' | 'merge' = 'replace') => {
        if (importStatus !== 'idle') return;
        if (mode === 'replace' && showExport) {
            setConfirmReplaceOpen(true);
            return;
        }
        importModeRef.current = mode;
        fileInputRef.current?.click();
    }, [importStatus, showExport]);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const mode = importModeRef.current;
        useSettingsStore.getState().setIsImporting(true);
        setImportStatus('loading');
        setErrorMessage("");

        const MIN_LOADING_TIME = 1500; // Minimum time to show the loading state
        const startTime = Date.now();

        try {
            if (mode === 'merge') {
                await mergeUserData(file);
                await reloadAllStoresAfterSync();
            } else {
                await importUserData(file);
            }

            // ✅ Enforce minimum loading time for success
            const elapsed = Date.now() - startTime;
            if (elapsed < MIN_LOADING_TIME) {
                await new Promise(resolve => setTimeout(resolve, MIN_LOADING_TIME - elapsed));
            }

            setImportStatus('success');

            // Delay reload so the user sees the success state animation and message
            setTimeout(() => {
                if (window.location.hash.includes('wizard')) {
                    window.location.hash = '#/';
                }
                window.location.reload();
            }, 2000);

        } catch (error) {
            // ✅ Enforce minimum loading time for error (prevents instant flash to error state)
            const elapsed = Date.now() - startTime;
            if (elapsed < MIN_LOADING_TIME) {
                await new Promise(resolve => setTimeout(resolve, MIN_LOADING_TIME - elapsed));
            }

            console.error("Import failed:", error);
            const message = error instanceof Error ? error.message : "An unknown error occurred.";
            setErrorMessage(message);
            setImportStatus('error');
        } finally {
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    // ✅ React Portal ensures the overlay is attached to document.body
    const overlayContent = importStatus !== 'idle' ? createPortal(
        <div
            className="fixed inset-0 z-9999 flex flex-col items-center justify-center bg-secondary dark:bg-background"
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-status-title"
        >
            <div className="glass p-8 rounded-3xl flex flex-col items-center gap-4 max-w-sm w-full mx-4 text-center">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={importStatus}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2, ease: "linear" }}
                        className="flex flex-col items-center gap-4 w-full"
                    >
                        {importStatus === 'loading' && (
                            <>
                                <Loader2 className="size-10 animate-spin text-primary" />
                                <div className="flex flex-col gap-y-1">
                                    <Typography id="import-status-title" variant="md" weight="semibold">
                                        Importing Data...
                                    </Typography>
                                    <Typography variant="sm" className="text-muted-foreground">
                                        Please do not close this window.
                                    </Typography>
                                </div>
                            </>
                        )}

                        {importStatus === 'success' && (
                            <>
                                <motion.div
                                    initial={{ scale: 0.8, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    transition={{ duration: 0.3, ease: "linear" }}
                                >
                                    <CheckCircle2 className="size-10 text-success" />
                                </motion.div>
                                <div className="flex flex-col gap-y-1">
                                    <Typography id="import-status-title" variant="md" weight="semibold">
                                        Import Successful!
                                    </Typography>
                                    <Typography variant="sm" className="text-muted-foreground">
                                        Reloading application...
                                    </Typography>
                                </div>
                            </>
                        )}

                        {importStatus === 'error' && (
                            <>
                                <motion.div
                                    initial={{ scale: 0.8, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    transition={{ duration: 0.3, ease: "linear" }}
                                >
                                    <XCircle className="size-10 text-destructive" />
                                </motion.div>
                                <div className="flex flex-col gap-y-1">
                                    <Typography id="import-status-title" variant="md" weight="semibold">
                                        Import Failed
                                    </Typography>
                                    <Typography variant="sm" className="text-muted-foreground mb-2">
                                        {errorMessage}
                                    </Typography>
                                </div>
                                <Button
                                    variant="primary"
                                    onClick={() => {
                                        useSettingsStore.getState().setIsImporting(false);
                                        setImportStatus('idle');
                                    }}
                                    className="w-full"
                                >
                                    Try Again
                                </Button>
                            </>
                        )}
                    </motion.div>
                </AnimatePresence>
            </div>
        </div>,
        document.body
    ) : null;

    const importButton = (
        <Button
            leftIcon={importStatus === 'loading' ? <Loader2 className="size-4 animate-spin" /> : <UploadIcon className="size-4" />}
            variant={importButtonVariant ?? (showExport ? "primary" : "primary-active")}
            onClick={() => handleImportClick('replace')}
            size={importButtonSize}
            disabled={importStatus === 'loading'}
            className={importButtonClassName}
        >
            <Typography variant="sm" weight={importLabelWeight}>
                {importStatus === 'loading' ? "Importing..." : importLabel}
            </Typography>
        </Button>
    );

    const fileInput = (
        <input
            type="file"
            accept=".json,application/json"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
        />
    );

    if (triggerOnly) {
        return (
            <>
                {overlayContent}
                {importButton}
                {fileInput}
            </>
        );
    }

    if (!showExport) {
        return (
            <div className="flex flex-col gap-2 md:gap-4">
                {overlayContent}

                <div className="space-y-1">
                    <Typography variant="md" weight="semibold">
                        Restore from Backup
                    </Typography>

                    <Typography variant="sm" className="text-muted-foreground">
                        Have an existing backup file? Restore your settings, widgets, and preferences instantly.
                    </Typography>
                </div>

                <div className="flex flex-col sm:flex-row gap-1 md:gap-3">
                    {importButton}
                </div>

                {fileInput}
            </div>
        );
    }

    return (
        <SettingSection
            title="Backup & Restore"
            description="Save a copy of all your data or restore from a previous backup."
        >
            {overlayContent}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <SettingCard className="justify-between gap-y-4">
                    <div className="flex flex-col gap-y-1">
                        <Typography variant="sm" weight="semibold">
                            Export Data
                        </Typography>
                        <Typography variant="xs" className="text-muted-foreground">
                            Download a JSON backup of all your settings, bookmarks, widgets, and preferences.
                        </Typography>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <Button
                            leftIcon={<DownloadIcon className="size-4" />}
                            variant="primary"
                            onClick={handleExport}
                            size="sm"
                            disabled={importStatus === 'loading'}
                        >
                            <Typography variant="sm">Export Data</Typography>
                        </Button>
                    </div>
                </SettingCard>

                <SettingCard className="justify-between gap-y-4">
                    <div className="flex flex-col gap-y-1">
                        <Typography variant="sm" weight="semibold">
                            Import &amp; Merge
                        </Typography>
                        <Typography variant="xs" className="text-muted-foreground">
                            Replace your current data with a backup file, or merge it with what you already have.
                        </Typography>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {importButton}

                        <Button
                            leftIcon={<GitMergeIcon className="size-4" />}
                            variant="ghost"
                            onClick={() => handleImportClick('merge')}
                            size="sm"
                            disabled={importStatus === 'loading'}
                        >
                            <Typography variant="sm">Merge Backup</Typography>
                        </Button>
                    </div>
                </SettingCard>
            </div>

            {fileInput}

            <ConfirmDialog
                open={confirmReplaceOpen}
                onClose={() => setConfirmReplaceOpen(false)}
                onCancel={() => setConfirmReplaceOpen(false)}
                onConfirm={() => {
                    setConfirmReplaceOpen(false);
                    importModeRef.current = 'replace';
                    fileInputRef.current?.click();
                }}
                title="Replace local data with backup?"
                description="Importing a backup replaces all current settings, bookmarks, widgets, and notes on this device. Use Merge Backup if you want to combine data instead."
                cancelText="Cancel"
                confirmText="Choose Backup File"
                confirmVariant="destructive"
            />
        </SettingSection>
    );
}