import { useCallback, useEffect, useState } from 'react';
import browser from 'webextension-polyfill';
import {
    HardDriveIcon,
    Loader2,
    LockIcon,
    RefreshCwIcon,
    UnlinkIcon,
} from 'lucide-react';
import { Typography } from "@aure/ui/typography";
import ExistingRemoteDataModal from '@/components/sync/ExistingRemoteDataModal';
import UnlockSyncModal from '@/components/sync/UnlockSyncModal';
import { Badge } from "@aure/ui/badge";
import { Button } from "@aure/ui/button";
import { ConfirmDialog } from "@aure/ui/dialog";
import { Skeleton } from "@aure/ui/skeleton";
import {
    SettingCard,
    SettingPasswordInput,
    SettingSelectRow,
    SettingToggleRow,
} from "../../shared";
import { SYNC_STORAGE_KEYS } from '@/constants/storage_keys';
import {
    applyInitialSyncStrategy,
    connectGoogleDriveAndSync,
    connectGoogleDriveCheckingRemote,
    DEFAULT_SYNC_CONFIG,
    DEFAULT_SYNC_STATUS,
    deletePassphraseKey,
    getSyncConfig,
    getSyncStatus,
    isEncryptedSyncError,
    reconfigureSyncAlarm,
    reloadAllStoresAfterSync,
    requestBackgroundSyncNow,
    saveSyncConfig,
    updateSyncEncryption,
    type SyncConfig,
    type SyncStatus,
    type SyncStrategy,
} from '@/lib/sync';
import { toast } from "@aure/ui/toast";

const INTERVAL_OPTIONS = [
    { label: 'Every 5 minutes', value: 5 },
    { label: 'Every 15 minutes', value: 15 },
    { label: 'Every 30 minutes', value: 30 },
    { label: 'Every 60 minutes', value: 60 },
] as const;

type SyncViewState = 'disconnected' | 'pending-setup' | 'locked' | 'ready';

function deriveSyncViewState(
    config: SyncConfig,
    status: SyncStatus,
    isUnlockingFromLock: boolean
): SyncViewState {
    const hasAccount = config.provider === 'gdrive' && Boolean(config.gdrive?.accessToken);
    if (!hasAccount) return 'disconnected';
    if (config.pendingStrategyChoice) return 'pending-setup';
    if (isEncryptedSyncError(status.lastError) || isUnlockingFromLock) return 'locked';
    return 'ready';
}

function formatTimestamp(ts: number | null): string {
    if (!ts) return 'Never';
    try {
        return new Date(ts).toLocaleString();
    } catch {
        return 'Unknown';
    }
}

export default function SyncTabDetails() {
    const [config, setConfig] = useState<SyncConfig>(DEFAULT_SYNC_CONFIG);
    const [status, setStatus] = useState<SyncStatus>(DEFAULT_SYNC_STATUS);
    const [loading, setLoading] = useState(true);

    // Encryption form state
    const [encryptionEnabled, setEncryptionEnabled] = useState(false);
    const [passphrase, setPassphrase] = useState('');
    const [passphraseConfirm, setPassphraseConfirm] = useState('');

    // Action & modal state
    const [isSyncing, setIsSyncing] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);
    const [showUnlockModal, setShowUnlockModal] = useState(false);
    const [unlockError, setUnlockError] = useState<string | null>(null);
    const [unlockStrategy, setUnlockStrategy] = useState<SyncStrategy>('merge');
    const [unlockVerifyOnly, setUnlockVerifyOnly] = useState(false);
    const [showChoiceModal, setShowChoiceModal] = useState(false);
    const [showDisconnectConfirm, setShowDisconnectConfirm] = useState(false);

    const refreshSyncState = useCallback(async () => {
        const [cfg, st] = await Promise.all([getSyncConfig(), getSyncStatus()]);
        setConfig(cfg);
        setStatus(st);
        setEncryptionEnabled(cfg.encryptionEnabled);
        return { cfg, st };
    }, []);

    useEffect(() => {
        let isMounted = true;

        const init = async () => {
            const [cfg, st] = await Promise.all([getSyncConfig(), getSyncStatus()]);
            if (!isMounted) return;
            setConfig(cfg);
            setStatus(st);
            setEncryptionEnabled(cfg.encryptionEnabled);
            setLoading(false);
        };

        void init();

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
            if (changes[SYNC_STORAGE_KEYS.syncStatus]?.newValue) {
                setStatus(changes[SYNC_STORAGE_KEYS.syncStatus].newValue as SyncStatus);
            }
            if (changes[SYNC_STORAGE_KEYS.syncConfig]?.newValue) {
                const nextCfg = changes[SYNC_STORAGE_KEYS.syncConfig].newValue as SyncConfig;
                setConfig(nextCfg);
                setEncryptionEnabled(nextCfg.encryptionEnabled);
            }
        };

        storageApi.onChanged.addListener(listener);
        return () => {
            isMounted = false;
            storageApi.onChanged.removeListener(listener);
        };
    }, []);

    const openPendingSetupModal = (cfg: SyncConfig) => {
        if (cfg.pendingNeedsUnlock) {
            setUnlockVerifyOnly(true);
            setUnlockError(
                'Remote sync data is encrypted. Enter your sync passphrase to unlock it.'
            );
            setShowUnlockModal(true);
        } else {
            setShowChoiceModal(true);
        }
    };

    const handleDisconnect = async (silent = false) => {
        await deletePassphraseKey().catch(() => {});
        const nextConfig: SyncConfig = { ...DEFAULT_SYNC_CONFIG };
        await saveSyncConfig(nextConfig);
        setConfig(nextConfig);
        setEncryptionEnabled(false);
        setPassphrase('');
        setPassphraseConfirm('');
        await reconfigureSyncAlarm();
        if (!silent) {
            toast.info('Google Drive disconnected. Your local data remains untouched.');
        }
    };

    const handleInitialConnect = async () => {
        setIsConnecting(true);
        try {
            const { hasRemoteData, config: nextConfig } = await connectGoogleDriveCheckingRemote();
            setConfig(nextConfig);
            setStatus(await getSyncStatus());
            if (hasRemoteData) {
                openPendingSetupModal(nextConfig);
            } else {
                toast.success(
                    nextConfig.gdrive?.accountEmail
                        ? `Connected & synced with ${nextConfig.gdrive.accountEmail}!`
                        : 'Connected & synced with Google Drive!'
                );
            }
        } catch (err) {
            await refreshSyncState();
            if (isEncryptedSyncError(err)) {
                setUnlockVerifyOnly(false);
                setUnlockStrategy('merge');
                setUnlockError(
                    err instanceof Error
                        ? err.message
                        : 'Remote sync data is encrypted. Enter your sync passphrase to decrypt it.'
                );
                setShowUnlockModal(true);
            } else {
                toast.error(err instanceof Error ? err.message : String(err));
            }
        } finally {
            setIsConnecting(false);
        }
    };

    const handleReconnectOrSwitch = async () => {
        setIsConnecting(true);
        try {
            const nextConfig = await connectGoogleDriveAndSync();
            setConfig(nextConfig);
            setStatus(await getSyncStatus());
            toast.success(
                nextConfig.gdrive?.accountEmail
                    ? `Connected & synced with ${nextConfig.gdrive.accountEmail}!`
                    : 'Connected & synced with Google Drive!'
            );
        } catch (err) {
            await refreshSyncState();
            if (isEncryptedSyncError(err)) {
                setUnlockVerifyOnly(false);
                setUnlockStrategy('merge');
                setUnlockError(
                    err instanceof Error
                        ? err.message
                        : 'Remote sync data is encrypted. Enter your sync passphrase to decrypt it.'
                );
                setShowUnlockModal(true);
            } else {
                toast.error(err instanceof Error ? err.message : String(err));
            }
        } finally {
            setIsConnecting(false);
        }
    };

    const handleSelectInitialStrategy = async (strategy: SyncStrategy) => {
        setShowChoiceModal(false);
        setIsSyncing(true);
        try {
            const nextConfig = await applyInitialSyncStrategy(strategy);
            setConfig(nextConfig);
            setStatus(await getSyncStatus());
            toast.success(
                strategy === 'use-remote'
                    ? 'Restored your workspace from Google Drive!'
                    : 'Merged & synced with Google Drive!'
            );
        } catch (err) {
            await refreshSyncState();
            if (isEncryptedSyncError(err)) {
                setUnlockVerifyOnly(false);
                setUnlockStrategy(strategy);
                setUnlockError(
                    err instanceof Error
                        ? err.message
                        : 'Remote sync data is encrypted. Enter your sync passphrase to decrypt it.'
                );
                setShowUnlockModal(true);
            } else {
                toast.error(err instanceof Error ? err.message : String(err));
            }
        } finally {
            setIsSyncing(false);
        }
    };

    const handleSyncNow = async () => {
        setIsSyncing(true);
        try {
            await requestBackgroundSyncNow();
            await reloadAllStoresAfterSync();
            setStatus(await getSyncStatus());
            toast.success('All data synced!');
        } catch (err) {
            toast.error(err instanceof Error ? err.message : String(err));
            setStatus(await getSyncStatus());
        } finally {
            setIsSyncing(false);
        }
    };

    const handleToggleEnabled = async (checked: boolean) => {
        const next: SyncConfig = {
            ...config,
            enabled: checked,
            autoSyncIntervalMinutes:
                checked && config.autoSyncIntervalMinutes <= 0
                    ? 15
                    : config.autoSyncIntervalMinutes,
        };
        await saveSyncConfig(next);
        setConfig(next);
        await reconfigureSyncAlarm();
        toast.info(checked ? 'Automatic sync enabled' : 'Automatic sync paused');
    };

    const handleIntervalChange = async (minutes: number) => {
        const next: SyncConfig = { ...config, autoSyncIntervalMinutes: minutes };
        await saveSyncConfig(next);
        setConfig(next);
        await reconfigureSyncAlarm();
        toast.success(`Sync interval set to every ${minutes} minutes`);
    };

    const handleSaveEncryption = async () => {
        if (encryptionEnabled) {
            if (passphrase.length < 8) {
                toast.error('Passphrase must be at least 8 characters long.');
                return;
            }
            if (passphrase !== passphraseConfirm) {
                toast.error('Passphrases do not match.');
                return;
            }
        }

        const wasEnabled = config.encryptionEnabled;
        setIsSyncing(true);
        try {
            const nextConfig = await updateSyncEncryption(encryptionEnabled, passphrase);
            setConfig(nextConfig);
            setPassphrase('');
            setPassphraseConfirm('');
            if (nextConfig.provider === 'gdrive' && nextConfig.gdrive?.accessToken) {
                await reloadAllStoresAfterSync();
                setStatus(await getSyncStatus());
            }
            toast.success(
                encryptionEnabled
                    ? wasEnabled
                        ? 'Passphrase updated & synced!'
                        : 'Encryption enabled & synced!'
                    : 'Encryption disabled.'
            );
        } catch (err) {
            toast.error(err instanceof Error ? err.message : String(err));
            setStatus(await getSyncStatus());
        } finally {
            setIsSyncing(false);
        }
    };

    // Keep the UI behind the unlock modal stable while unlocking from a locked state
    const isUnlockingFromLock = showUnlockModal && !unlockVerifyOnly;
    const viewState = deriveSyncViewState(config, status, isUnlockingFromLock);
    const isSyncRunning = isSyncing || status.state === 'syncing' || isConnecting;
    const hasConnectionError =
        viewState === 'ready' && Boolean(status.lastError && !isEncryptedSyncError(status.lastError));

    if (loading) {
        return (
            <div className="flex flex-col gap-y-4">
                <Skeleton className="h-6 w-44 rounded-xl" />
                <Skeleton className="h-24 w-full rounded-3xl" />
                <Skeleton className="h-16 w-full rounded-3xl" />
            </div>
        );
    }

    return (
        <div className="h-fit flex-1 flex flex-col gap-y-6">
            {viewState === 'disconnected' && (
                <SettingCard className="gap-y-4">
                    <div className="flex flex-col gap-y-1">
                        <Typography variant="md" weight="semibold">
                            Google Drive Sync
                        </Typography>
                        <Typography variant="xs" className="text-muted-foreground leading-relaxed">
                            Sync your bookmarks, notes, widgets, settings, and custom wallpapers directly to a hidden app folder inside your own Google Drive. Aure never runs a sync server and cannot access any other files in your Drive.
                        </Typography>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="p-3 rounded-2xl bg-secondary/40 flex flex-col gap-y-0.5">
                            <Typography variant="xs" weight="semibold">1. Connect Drive</Typography>
                            <Typography variant="xxs" className="text-muted-foreground">Sign in with your Google account</Typography>
                        </div>
                        <div className="p-3 rounded-2xl bg-secondary/40 flex flex-col gap-y-0.5">
                            <Typography variant="xs" weight="semibold">2. Choose Strategy</Typography>
                            <Typography variant="xxs" className="text-muted-foreground">Merge or restore existing backups</Typography>
                        </div>
                        <div className="p-3 rounded-2xl bg-secondary/40 flex flex-col gap-y-0.5">
                            <Typography variant="xs" weight="semibold">3. Encrypt (Optional)</Typography>
                            <Typography variant="xxs" className="text-muted-foreground">Protect data with AES-256-GCM</Typography>
                        </div>
                    </div>

                    <Button
                        variant="primary-active"
                        size="md"
                        onClick={handleInitialConnect}
                        disabled={isSyncRunning}
                        leftIcon={
                            isConnecting ? (
                                <Loader2 className="size-4 animate-spin" />
                            ) : (
                                <HardDriveIcon className="size-4" />
                            )
                        }
                        className="w-full sm:w-fit"
                    >
                        <Typography variant="sm" weight="medium">
                            {isConnecting ? 'Connecting...' : 'Continue with Google Drive'}
                        </Typography>
                    </Button>
                </SettingCard>
            )}

            {viewState === 'pending-setup' && (
                <SettingCard>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-col gap-y-0.5">
                            <div className="flex items-center gap-x-2">
                                <Typography variant="md" weight="semibold">
                                    Google Drive Sync
                                </Typography>
                                <Badge variant="secondary" size="xs" withDot>
                                    Setup Incomplete
                                </Badge>
                            </div>
                            <Typography variant="xs" className="text-muted-foreground">
                                {config.gdrive?.accountEmail
                                    ? `Connected as ${config.gdrive.accountEmail}. Choose how to handle your existing Google Drive data to finish.`
                                    : 'Choose how to handle your existing Google Drive data to finish setup.'}
                            </Typography>
                        </div>

                        <div className="flex items-center gap-2">
                            <Button
                                variant="primary-active"
                                size="sm"
                                onClick={() => openPendingSetupModal(config)}
                                disabled={isSyncRunning}
                            >
                                <Typography variant="xs" weight="medium">
                                    Continue Setup
                                </Typography>
                            </Button>
                            <Button
                                variant="ghost-destructive"
                                size="sm"
                                onClick={() => setShowDisconnectConfirm(true)}
                                disabled={isSyncRunning}
                                leftIcon={<UnlinkIcon className="size-3.5" />}
                            >
                                <Typography variant="xs" weight="medium">
                                    Disconnect
                                </Typography>
                            </Button>
                        </div>
                    </div>
                </SettingCard>
            )}

            {(viewState === 'locked' || viewState === 'ready') && (
                <>
                    {/* Account & Status Header */}
                    <SettingCard>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-col gap-y-0.5">
                            <div className="flex items-center gap-x-2 flex-wrap">
                                <Typography variant="md" weight="semibold">
                                    Google Drive Sync
                                </Typography>
                                {viewState === 'locked' ? (
                                    <Badge variant="secondary" size="xs" withDot>
                                        Locked
                                    </Badge>
                                ) : hasConnectionError ? (
                                    <Badge variant="destructive" size="xs" withDot>
                                        Error
                                    </Badge>
                                ) : isSyncRunning ? (
                                    <Badge variant="default" size="xs" withDot>
                                        Syncing
                                    </Badge>
                                ) : config.enabled ? (
                                    <Badge variant="success" size="xs" withDot>
                                        {status.pendingChanges ? 'Pending' : 'Synced'}
                                    </Badge>
                                ) : (
                                    <Badge variant="secondary" size="xs">
                                        Manual
                                    </Badge>
                                )}
                            </div>
                            <Typography variant="xs" className="text-muted-foreground">
                                {config.gdrive?.accountEmail ? `${config.gdrive.accountEmail} · ` : ''}
                                Last synced: {formatTimestamp(status.lastSyncedAt)}
                            </Typography>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {viewState === 'ready' && (
                                <>
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={handleSyncNow}
                                        disabled={isSyncRunning}
                                        leftIcon={
                                            isSyncRunning ? (
                                                <Loader2 className="size-3.5 animate-spin" />
                                            ) : (
                                                <RefreshCwIcon className="size-3.5" />
                                            )
                                        }
                                    >
                                        <Typography variant="xs" weight="medium">
                                            {isSyncRunning ? 'Syncing...' : 'Sync Now'}
                                        </Typography>
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={handleReconnectOrSwitch}
                                        disabled={isSyncRunning}
                                    >
                                        <Typography variant="xs" weight="medium">
                                            Switch Account
                                        </Typography>
                                    </Button>
                                </>
                            )}
                            <Button
                                variant="ghost-destructive"
                                size="sm"
                                onClick={() => setShowDisconnectConfirm(true)}
                                disabled={isSyncRunning}
                                leftIcon={<UnlinkIcon className="size-3.5" />}
                            >
                                <Typography variant="xs" weight="medium">
                                    Disconnect
                                </Typography>
                            </Button>
                        </div>
                    </div>
                    </SettingCard>

                    {viewState === 'locked' && (
                        <div className="p-4 rounded-3xl bg-primary/10 border border-primary/25 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-start gap-x-2 min-w-0 flex-1">
                                <LockIcon className="size-4 text-primary shrink-0 mt-0.5" />
                                <Typography variant="xs" className="text-foreground">
                                    Your synced data is encrypted. Enter your sync passphrase to unlock and sync.
                                </Typography>
                            </div>
                            <Button
                                variant="primary-active"
                                size="sm"
                                onClick={() => {
                                    setUnlockVerifyOnly(false);
                                    setUnlockStrategy('merge');
                                    setUnlockError(status.lastError);
                                    setShowUnlockModal(true);
                                }}
                                disabled={isSyncRunning}
                                className="shrink-0"
                            >
                                <Typography variant="xs" weight="medium">
                                    Unlock
                                </Typography>
                            </Button>
                        </div>
                    )}

                    {hasConnectionError && (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <Typography variant="xs" className="text-destructive min-w-0 flex-1">
                                {status.lastError}
                            </Typography>
                            <Button
                                variant="primary"
                                size="sm"
                                onClick={handleReconnectOrSwitch}
                                disabled={isSyncRunning}
                                className="shrink-0"
                            >
                                <Typography variant="xs" weight="medium">
                                    {isConnecting ? 'Reconnecting...' : 'Reconnect'}
                                </Typography>
                            </Button>
                        </div>
                    )}

                    {viewState === 'ready' && (
                        <>
                            {/* Row: Automatic Background Sync */}
                            <SettingToggleRow
                                className="pt-4 border-t border-border/40"
                                label="Automatic Background Sync"
                                description="Automatically sync changes in the background across your connected devices."
                                checked={config.enabled}
                                onCheckedChange={handleToggleEnabled}
                            />

                            {/* Row: Sync Frequency */}
                            {config.enabled && (
                                <SettingSelectRow
                                    className="pt-4 border-t border-border/40"
                                    label="Sync Frequency"
                                    description="How often Aure checks Google Drive for updates."
                                    value={
                                        config.autoSyncIntervalMinutes > 0
                                            ? config.autoSyncIntervalMinutes
                                            : 15
                                    }
                                    options={INTERVAL_OPTIONS}
                                    onValueChange={handleIntervalChange}
                                />
                            )}

                            {/* Row: Password Encryption */}
                            <div className="pt-4 border-t border-border/40 flex flex-col gap-y-3">
                                <SettingToggleRow
                                    label="Password Encryption (Optional)"
                                    description="Encrypt your synced data with a passphrase (AES-256-GCM) before uploading to Google Drive."
                                    checked={encryptionEnabled}
                                    onCheckedChange={setEncryptionEnabled}
                                />

                                {(encryptionEnabled || config.encryptionEnabled) && (
                                    <div className="flex flex-col gap-y-3 pt-3 border-t border-border/40">
                                        {encryptionEnabled && (
                                            <div className="flex flex-col gap-y-2">
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                    <SettingPasswordInput
                                                        id="sync-passphrase"
                                                        label="Passphrase"
                                                        autoComplete="new-password"
                                                        value={passphrase}
                                                        onChange={(e) => setPassphrase(e.target.value)}
                                                        placeholder={
                                                            config.encryptionEnabled
                                                                ? 'New passphrase (min 8 chars)'
                                                                : 'Minimum 8 characters'
                                                        }
                                                    />

                                                    <SettingPasswordInput
                                                        id="sync-passphrase-confirm"
                                                        label="Confirm Passphrase"
                                                        autoComplete="new-password"
                                                        value={passphraseConfirm}
                                                        onChange={(e) => setPassphraseConfirm(e.target.value)}
                                                        placeholder={
                                                            config.encryptionEnabled
                                                                ? 'Re-enter new passphrase'
                                                                : 'Re-enter passphrase'
                                                        }
                                                        showLabel="Show confirm passphrase"
                                                        hideLabel="Hide confirm passphrase"
                                                    />
                                                </div>

                                                {(passphrase.length > 0 || passphraseConfirm.length > 0) && (
                                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                                        <Typography
                                                            variant="xs"
                                                            className={passphrase.length >= 8 ? "text-success" : "text-warning"}
                                                        >
                                                            {passphrase.length >= 8
                                                                ? "Length: 8+ characters"
                                                                : `${passphrase.length}/8 characters minimum`}
                                                        </Typography>
                                                        {passphraseConfirm.length > 0 && (
                                                            <Typography
                                                                variant="xs"
                                                                className={passphrase === passphraseConfirm ? "text-success" : "text-destructive"}
                                                            >
                                                                {passphrase === passphraseConfirm
                                                                    ? "Passphrases match"
                                                                    : "Passphrases do not match"}
                                                            </Typography>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <div className="flex flex-col gap-y-3">
                                            <Typography variant="xs" className="text-muted-foreground">
                                                {encryptionEnabled
                                                    ? config.encryptionEnabled
                                                        ? 'Passphrase is saved securely on this device. Enter a new one above to update it.'
                                                        : 'Do not lose your passphrase — forgotten passphrases cannot be recovered.'
                                                    : 'Click Disable Encryption to store your synced data without a passphrase.'}
                                            </Typography>
                                            <div className="flex justify-end">
                                                <Button
                                                    variant="primary-active"
                                                    size="sm"
                                                    onClick={handleSaveEncryption}
                                                    disabled={isSyncRunning}
                                                    className="w-full sm:w-fit"
                                                >
                                                    <Typography variant="xs" weight="medium">
                                                        {encryptionEnabled
                                                            ? config.encryptionEnabled
                                                                ? 'Update Passphrase'
                                                                : 'Enable Encryption'
                                                            : 'Disable Encryption'}
                                                    </Typography>
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </>
            )}

            <UnlockSyncModal
                open={showUnlockModal}
                onClose={(reason) => {
                    const wasVerifyOnly = unlockVerifyOnly;
                    setShowUnlockModal(false);
                    setUnlockVerifyOnly(false);
                    if (reason === 'cancel' && wasVerifyOnly) {
                        void handleDisconnect(true);
                    }
                }}
                initialError={unlockError}
                strategy={unlockStrategy}
                verifyOnly={unlockVerifyOnly}
                onUnlocked={async () => {
                    await refreshSyncState();
                    if (unlockVerifyOnly) {
                        setUnlockVerifyOnly(false);
                        setShowChoiceModal(true);
                    } else {
                        toast.success('Sync unlocked & synced!');
                    }
                }}
            />

            <ExistingRemoteDataModal
                open={showChoiceModal}
                onClose={() => {
                    setShowChoiceModal(false);
                    void handleDisconnect(true);
                }}
                onSelectStrategy={(strategy) => {
                    void handleSelectInitialStrategy(strategy);
                }}
            />

            <ConfirmDialog
                open={showDisconnectConfirm}
                onClose={() => setShowDisconnectConfirm(false)}
                onCancel={() => setShowDisconnectConfirm(false)}
                onConfirm={() => {
                    setShowDisconnectConfirm(false);
                    void handleDisconnect();
                }}
                title="Disconnect Google Drive?"
                description="Automatic sync will stop and your local encryption passphrase key will be removed. Your local data and Google Drive files will remain intact."
                cancelText="Cancel"
                confirmText="Disconnect"
                confirmVariant="destructive"
            />
        </div>
    );
}
