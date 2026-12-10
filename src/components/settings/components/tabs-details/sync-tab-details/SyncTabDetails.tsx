import { useCallback, useEffect, useState } from 'react';
import browser from 'webextension-polyfill';
import {
    EyeIcon,
    EyeOffIcon,
    HardDriveIcon,
    Loader2,
    LockIcon,
    RefreshCwIcon,
    UnlinkIcon,
} from 'lucide-react';
import { BetterTypography } from '@/components/common/BetterTypography';
import ExistingRemoteDataModal from '@/components/sync/ExistingRemoteDataModal';
import UnlockSyncModal from '@/components/sync/UnlockSyncModal';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Dropdown from '@/components/ui/Dropdown';
import TextInput from '@/components/ui/TextInput';
import Toggle from '@/components/ui/Toggle';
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
import { toast } from '@/stores/useToastStore';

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
    const [showPassphrase, setShowPassphrase] = useState(false);
    const [showPassphraseConfirm, setShowPassphraseConfirm] = useState(false);

    // Action & modal state
    const [isSyncing, setIsSyncing] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);
    const [showUnlockModal, setShowUnlockModal] = useState(false);
    const [unlockError, setUnlockError] = useState<string | null>(null);
    const [unlockStrategy, setUnlockStrategy] = useState<SyncStrategy>('merge');
    const [unlockVerifyOnly, setUnlockVerifyOnly] = useState(false);
    const [showChoiceModal, setShowChoiceModal] = useState(false);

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
            setShowPassphrase(false);
            setShowPassphraseConfirm(false);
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
            <div className="flex items-center justify-center py-12">
                <Loader2 className="size-6 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="h-fit flex-1 flex flex-col gap-y-4">
            {viewState === 'disconnected' && (
                <>
                    <div className="flex flex-col gap-y-1">
                        <BetterTypography variant="md" weight="semibold">
                            Google Drive Sync
                        </BetterTypography>
                        <BetterTypography variant="xs" className="text-muted-foreground leading-relaxed">
                            Sync your bookmarks, notes, widgets, settings, and custom wallpapers directly to a hidden app folder inside your own Google Drive. Aure never runs a sync server and cannot access any other files in your Drive.
                        </BetterTypography>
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
                        <BetterTypography variant="sm" weight="medium">
                            {isConnecting ? 'Connecting...' : 'Continue with Google Drive'}
                        </BetterTypography>
                    </Button>
                </>
            )}

            {viewState === 'pending-setup' && (
                <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-col gap-y-0.5">
                            <div className="flex items-center gap-x-2">
                                <BetterTypography variant="md" weight="semibold">
                                    Google Drive Sync
                                </BetterTypography>
                                <Badge variant="secondary" size="xs" withDot>
                                    Setup Incomplete
                                </Badge>
                            </div>
                            <BetterTypography variant="xs" className="text-muted-foreground">
                                {config.gdrive?.accountEmail
                                    ? `Connected as ${config.gdrive.accountEmail}. Choose how to handle your existing Google Drive data to finish.`
                                    : 'Choose how to handle your existing Google Drive data to finish setup.'}
                            </BetterTypography>
                        </div>

                        <div className="flex items-center gap-2">
                            <Button
                                variant="primary-active"
                                size="sm"
                                onClick={() => openPendingSetupModal(config)}
                                disabled={isSyncRunning}
                            >
                                <BetterTypography variant="xs" weight="medium">
                                    Continue Setup
                                </BetterTypography>
                            </Button>
                            <Button
                                variant="ghost-destructive"
                                size="sm"
                                onClick={() => void handleDisconnect()}
                                disabled={isSyncRunning}
                                leftIcon={<UnlinkIcon className="size-3.5" />}
                            >
                                <BetterTypography variant="xs" weight="medium">
                                    Disconnect
                                </BetterTypography>
                            </Button>
                        </div>
                    </div>
                </>
            )}

            {(viewState === 'locked' || viewState === 'ready') && (
                <>
                    {/* Account & Status Header */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-col gap-y-0.5">
                            <div className="flex items-center gap-x-2 flex-wrap">
                                <BetterTypography variant="md" weight="semibold">
                                    Google Drive Sync
                                </BetterTypography>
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
                            <BetterTypography variant="xs" className="text-muted-foreground">
                                {config.gdrive?.accountEmail ? `${config.gdrive.accountEmail} · ` : ''}
                                Last synced: {formatTimestamp(status.lastSyncedAt)}
                            </BetterTypography>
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
                                        <BetterTypography variant="xs" weight="medium">
                                            {isSyncRunning ? 'Syncing...' : 'Sync Now'}
                                        </BetterTypography>
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={handleReconnectOrSwitch}
                                        disabled={isSyncRunning}
                                    >
                                        <BetterTypography variant="xs" weight="medium">
                                            Switch Account
                                        </BetterTypography>
                                    </Button>
                                </>
                            )}
                            <Button
                                variant="ghost-destructive"
                                size="sm"
                                onClick={() => void handleDisconnect()}
                                disabled={isSyncRunning}
                                leftIcon={<UnlinkIcon className="size-3.5" />}
                            >
                                <BetterTypography variant="xs" weight="medium">
                                    Disconnect
                                </BetterTypography>
                            </Button>
                        </div>
                    </div>

                    {viewState === 'locked' && (
                        <div className="p-3 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-between gap-3">
                            <div className="flex items-start gap-x-2">
                                <LockIcon className="size-4 text-primary shrink-0 mt-0.5" />
                                <BetterTypography variant="xs" className="text-foreground">
                                    Your synced data is encrypted. Enter your sync passphrase to unlock and sync.
                                </BetterTypography>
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
                                <BetterTypography variant="xs" weight="medium">
                                    Unlock
                                </BetterTypography>
                            </Button>
                        </div>
                    )}

                    {hasConnectionError && (
                        <div className="flex items-center justify-between gap-3">
                            <BetterTypography variant="xs" className="text-destructive">
                                {status.lastError}
                            </BetterTypography>
                            <Button
                                variant="primary"
                                size="sm"
                                onClick={handleReconnectOrSwitch}
                                disabled={isSyncRunning}
                                className="shrink-0"
                            >
                                <BetterTypography variant="xs" weight="medium">
                                    {isConnecting ? 'Reconnecting...' : 'Reconnect'}
                                </BetterTypography>
                            </Button>
                        </div>
                    )}

                    {viewState === 'ready' && (
                        <>
                            {/* Row: Automatic Background Sync */}
                            <div className="pt-4 border-t border-border/40 flex items-center justify-between gap-x-4">
                                <div className="flex flex-col gap-y-0.5">
                                    <BetterTypography variant="sm" weight="medium">
                                        Automatic Background Sync
                                    </BetterTypography>
                                    <BetterTypography variant="xs" className="text-muted-foreground">
                                        Automatically sync changes in the background across your connected devices.
                                    </BetterTypography>
                                </div>
                                <Toggle
                                    size="md"
                                    checked={config.enabled}
                                    onCheckedChange={handleToggleEnabled}
                                />
                            </div>

                            {/* Row: Sync Frequency */}
                            {config.enabled && (
                                <div className="pt-4 border-t border-border/40 flex items-center justify-between gap-x-4">
                                    <div className="flex flex-col gap-y-0.5">
                                        <BetterTypography variant="sm" weight="medium">
                                            Sync Frequency
                                        </BetterTypography>
                                        <BetterTypography variant="xs" className="text-muted-foreground">
                                            How often Aure checks Google Drive for updates.
                                        </BetterTypography>
                                    </div>
                                    <Dropdown
                                        value={
                                            config.autoSyncIntervalMinutes > 0
                                                ? config.autoSyncIntervalMinutes
                                                : 15
                                        }
                                        options={INTERVAL_OPTIONS}
                                        onValueChange={handleIntervalChange}
                                    />
                                </div>
                            )}

                            {/* Row: Password Encryption */}
                            <div className="pt-4 border-t border-border/40 flex flex-col gap-y-3">
                                <div className="flex items-center justify-between gap-x-4">
                                    <div className="flex flex-col gap-y-0.5">
                                        <BetterTypography variant="sm" weight="medium">
                                            Password Encryption (Optional)
                                        </BetterTypography>
                                        <BetterTypography variant="xs" className="text-muted-foreground">
                                            Encrypt your synced data with a passphrase (AES-256-GCM) before uploading to Google Drive.
                                        </BetterTypography>
                                    </div>
                                    <Toggle
                                        size="md"
                                        checked={encryptionEnabled}
                                        onCheckedChange={setEncryptionEnabled}
                                    />
                                </div>

                                {(encryptionEnabled || config.encryptionEnabled) && (
                                    <div className="flex flex-col gap-y-3 pt-3 border-t border-border/40">
                                        {encryptionEnabled && (
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                <div className="flex flex-col gap-y-1">
                                                    <BetterTypography variant="xs" weight="medium">
                                                        Passphrase
                                                    </BetterTypography>
                                                    <TextInput
                                                        type={showPassphrase ? 'text' : 'password'}
                                                        autoComplete="new-password"
                                                        value={passphrase}
                                                        onChange={(e) => setPassphrase(e.target.value)}
                                                        placeholder={
                                                            config.encryptionEnabled
                                                                ? 'New passphrase (min 8 chars)'
                                                                : 'Minimum 8 characters'
                                                        }
                                                        className="pr-10"
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowPassphrase((v) => !v)}
                                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                                                            aria-label={
                                                                showPassphrase
                                                                    ? 'Hide passphrase'
                                                                    : 'Show passphrase'
                                                            }
                                                        >
                                                            {showPassphrase ? (
                                                                <EyeOffIcon className="size-4" />
                                                            ) : (
                                                                <EyeIcon className="size-4" />
                                                            )}
                                                        </button>
                                                    </TextInput>
                                                </div>

                                                <div className="flex flex-col gap-y-1">
                                                    <BetterTypography variant="xs" weight="medium">
                                                        Confirm Passphrase
                                                    </BetterTypography>
                                                    <TextInput
                                                        type={showPassphraseConfirm ? 'text' : 'password'}
                                                        autoComplete="new-password"
                                                        value={passphraseConfirm}
                                                        onChange={(e) =>
                                                            setPassphraseConfirm(e.target.value)
                                                        }
                                                        placeholder={
                                                            config.encryptionEnabled
                                                                ? 'Re-enter new passphrase'
                                                                : 'Re-enter passphrase'
                                                        }
                                                        className="pr-10"
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setShowPassphraseConfirm((v) => !v)
                                                            }
                                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                                                            aria-label={
                                                                showPassphraseConfirm
                                                                    ? 'Hide confirm passphrase'
                                                                    : 'Show confirm passphrase'
                                                            }
                                                        >
                                                            {showPassphraseConfirm ? (
                                                                <EyeOffIcon className="size-4" />
                                                            ) : (
                                                                <EyeIcon className="size-4" />
                                                            )}
                                                        </button>
                                                    </TextInput>
                                                </div>
                                            </div>
                                        )}

                                        <div className="flex items-center justify-between gap-3">
                                            <BetterTypography variant="xs" className="text-muted-foreground">
                                                {encryptionEnabled
                                                    ? config.encryptionEnabled
                                                        ? 'Passphrase is saved securely on this device. Enter a new one above to update it.'
                                                        : 'Do not lose your passphrase — forgotten passphrases cannot be recovered.'
                                                    : 'Click Disable Encryption to store your synced data without a passphrase.'}
                                            </BetterTypography>
                                            <Button
                                                variant="primary"
                                                size="sm"
                                                onClick={handleSaveEncryption}
                                                disabled={isSyncRunning}
                                            >
                                                <BetterTypography variant="xs" weight="medium">
                                                    {encryptionEnabled
                                                        ? config.encryptionEnabled
                                                            ? 'Update Passphrase'
                                                            : 'Enable Encryption'
                                                        : 'Disable Encryption'}
                                                </BetterTypography>
                                            </Button>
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
        </div>
    );
}
