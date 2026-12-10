import { useEffect, useState } from 'react';
import browser from 'webextension-polyfill';
import {
    AlertTriangleIcon,
    CheckCircle2,
    CloudIcon,
    EyeIcon,
    EyeOffIcon,
    HardDriveIcon,
    Loader2,
    LockIcon,
    RefreshCwIcon,
    ShieldCheckIcon,
    UnlinkIcon,
} from 'lucide-react';
import { BetterTypography } from '@/components/common/BetterTypography';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import ClickToCopy from '@/components/ui/ClickToCopy';
import Dropdown from '@/components/ui/Dropdown';
import TextInput from '@/components/ui/TextInput';
import Toggle from '@/components/ui/Toggle';
import { SYNC_STORAGE_KEYS } from '@/constants/storage_keys';
import {
    connectGoogleDriveAndSync,
    DEFAULT_SYNC_CONFIG,
    DEFAULT_SYNC_STATUS,
    getDefaultGoogleClientId,
    getOrCreateDeviceId,
    getSyncConfig,
    getSyncStatus,
    reconfigureSyncAlarm,
    reloadAllStoresAfterSync,
    requestBackgroundSyncNow,
    saveSyncConfig,
    type SyncConfig,
    type SyncStatus,
} from '@/lib/sync';
import { toast } from '@/stores/useToastStore';

const INTERVAL_OPTIONS = [
    { label: 'Every 5 minutes', value: 5 },
    { label: 'Every 15 minutes', value: 15 },
    { label: 'Every 30 minutes', value: 30 },
    { label: 'Every 60 minutes', value: 60 },
    { label: 'Manual only', value: 0 },
] as const;

function formatTimestamp(ts: number | null): string {
    if (!ts) return 'Never';
    try {
        return new Date(ts).toLocaleString();
    } catch {
        return 'Unknown';
    }
}

export default function SyncTabDetails() {
    const defaultGoogleClientId = getDefaultGoogleClientId();

    const [config, setConfig] = useState<SyncConfig>(DEFAULT_SYNC_CONFIG);
    const [status, setStatus] = useState<SyncStatus>(DEFAULT_SYNC_STATUS);
    const [deviceId, setDeviceId] = useState<string>('');
    const [loading, setLoading] = useState(true);

    // Custom OAuth Client ID fallback (only shown if VITE_GOOGLE_CLIENT_ID is empty or toggled)
    const [showCustomClientId, setShowCustomClientId] = useState(!defaultGoogleClientId);
    const [gdriveClientId, setGdriveClientId] = useState(defaultGoogleClientId);

    // Encryption form state
    const [encryptionEnabled, setEncryptionEnabled] = useState(false);
    const [passphrase, setPassphrase] = useState('');
    const [passphraseConfirm, setPassphraseConfirm] = useState('');
    const [showPassphrase, setShowPassphrase] = useState(false);

    const [isSyncing, setIsSyncing] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);

    useEffect(() => {
        let isMounted = true;

        const init = async () => {
            const [cfg, st, devId] = await Promise.all([
                getSyncConfig(),
                getSyncStatus(),
                getOrCreateDeviceId(),
            ]);
            if (!isMounted) return;

            setConfig(cfg);
            setStatus(st);
            setDeviceId(devId);
            if (cfg.gdrive?.clientId) {
                setGdriveClientId(cfg.gdrive.clientId);
            }
            setEncryptionEnabled(cfg.encryptionEnabled);
            if (cfg.encryptionPassphrase) {
                setPassphrase(cfg.encryptionPassphrase);
                setPassphraseConfirm(cfg.encryptionPassphrase);
            }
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
                setConfig(changes[SYNC_STORAGE_KEYS.syncConfig].newValue as SyncConfig);
            }
        };

        storageApi.onChanged.addListener(listener);
        return () => {
            isMounted = false;
            storageApi.onChanged.removeListener(listener);
        };
    }, []);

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
        const next: SyncConfig = { ...config, enabled: checked };
        await saveSyncConfig(next);
        setConfig(next);
        await reconfigureSyncAlarm();
        toast.info(checked ? 'Automatic sync enabled' : 'Sync paused');
    };

    const handleIntervalChange = async (minutes: number) => {
        const next: SyncConfig = { ...config, autoSyncIntervalMinutes: minutes };
        await saveSyncConfig(next);
        setConfig(next);
        await reconfigureSyncAlarm();
        toast.success(
            minutes > 0 ? `Sync interval set to every ${minutes} minutes` : 'Set to manual sync only'
        );
    };

    const handleConnectGoogleDrive = async () => {
        const effectiveClientId = (showCustomClientId ? gdriveClientId : defaultGoogleClientId).trim();
        if (!effectiveClientId) {
            setShowCustomClientId(true);
            toast.error('Google OAuth Client ID is missing.');
            return;
        }

        setIsConnecting(true);
        try {
            const nextConfig = await connectGoogleDriveAndSync(effectiveClientId);
            setConfig(nextConfig);
            setStatus(await getSyncStatus());
            toast.success(
                nextConfig.gdrive?.accountEmail
                    ? `Connected & synced with ${nextConfig.gdrive.accountEmail}!`
                    : 'Connected & synced with Google Drive!'
            );
        } catch (err) {
            toast.error(err instanceof Error ? err.message : String(err));
        } finally {
            setIsConnecting(false);
        }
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

        const nextConfig: SyncConfig = {
            ...config,
            encryptionEnabled,
            encryptionPassphrase: encryptionEnabled ? passphrase : '',
        };
        await saveSyncConfig(nextConfig);
        setConfig(nextConfig);
        toast.success(encryptionEnabled ? 'Encryption enabled. Syncing...' : 'Encryption disabled.');
        if (nextConfig.enabled && nextConfig.provider === 'gdrive') {
            await handleSyncNow();
        }
    };

    const handleDisconnect = async () => {
        const nextConfig: SyncConfig = {
            ...DEFAULT_SYNC_CONFIG,
            encryptionEnabled: config.encryptionEnabled,
            encryptionPassphrase: config.encryptionPassphrase,
        };
        await saveSyncConfig(nextConfig);
        setConfig(nextConfig);
        await reconfigureSyncAlarm();
        toast.info('Google Drive disconnected. Your local data remains untouched.');
    };

    const redirectUri =
        typeof browser !== 'undefined' && browser.identity?.getRedirectURL
            ? browser.identity.getRedirectURL('oauth2')
            : '';

    const isConnected = config.provider === 'gdrive' && Boolean(config.gdrive?.accessToken);
    const isSyncRunning = isSyncing || status.state === 'syncing' || isConnecting;

    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="size-6 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="h-fit flex-1 flex flex-col gap-y-6">
            {/* Privacy Callout */}
            <div className="p-4 rounded-2xl liquid-glass flex flex-col gap-y-1">
                <div className="flex-row-center gap-x-2">
                    <ShieldCheckIcon className="size-4 text-success shrink-0" />
                    <BetterTypography variant="sm" weight="semibold" className="text-success">
                        Private Google Drive Sync (No Aure Servers)
                    </BetterTypography>
                </div>
                <BetterTypography variant="xs" className="text-muted-foreground">
                    Your bookmarks, notes, widgets, settings, and custom wallpapers sync directly to a hidden app folder inside your own Google Drive. Aure never runs a sync server and cannot access any other files in your Drive.
                </BetterTypography>
            </div>

            {/* Active Status Card (when connected) */}
            {isConnected && (
                <div className="p-4 rounded-2xl liquid-glass flex flex-col gap-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-x-2.5">
                            <CloudIcon className="size-5 text-primary shrink-0" />
                            <div className="flex flex-col">
                                <div className="flex items-center gap-x-2 flex-wrap">
                                    <BetterTypography variant="sm" weight="semibold">
                                        Google Drive Sync
                                    </BetterTypography>
                                    {config.gdrive?.accountEmail && (
                                        <BetterTypography variant="xs" className="text-muted-foreground">
                                            ({config.gdrive.accountEmail})
                                        </BetterTypography>
                                    )}
                                    {status.state === 'error' ? (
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
                                            Paused
                                        </Badge>
                                    )}
                                </div>
                                <BetterTypography variant="xs" className="text-muted-foreground">
                                    Last synced: {formatTimestamp(status.lastSyncedAt)}
                                </BetterTypography>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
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
                                variant="ghost-destructive"
                                size="sm"
                                onClick={handleDisconnect}
                                disabled={isSyncRunning}
                                leftIcon={<UnlinkIcon className="size-3.5" />}
                            >
                                <BetterTypography variant="xs" weight="medium">
                                    Disconnect
                                </BetterTypography>
                            </Button>
                        </div>
                    </div>

                    {status.lastError && (
                        <div className="p-3 rounded-xl bg-destructive/15 border border-destructive/30 flex items-start gap-x-2">
                            <AlertTriangleIcon className="size-4 text-destructive shrink-0 mt-0.5" />
                            <BetterTypography variant="xs" className="text-destructive">
                                {status.lastError}
                            </BetterTypography>
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-border/40">
                        <div className="flex-center-between gap-x-3">
                            <div className="flex flex-col">
                                <BetterTypography variant="sm" weight="medium">
                                    Automatic Background Sync
                                </BetterTypography>
                                <BetterTypography variant="xs" className="text-muted-foreground">
                                    Device ID: <span className="font-mono">{deviceId.slice(0, 8)}</span>
                                </BetterTypography>
                            </div>
                            <Toggle
                                size="sm"
                                checked={config.enabled}
                                onCheckedChange={handleToggleEnabled}
                            />
                        </div>

                        <div className="flex-center-between gap-x-3">
                            <BetterTypography variant="sm" weight="medium">
                                Sync Frequency
                            </BetterTypography>
                            <Dropdown
                                value={config.autoSyncIntervalMinutes}
                                options={INTERVAL_OPTIONS}
                                onValueChange={handleIntervalChange}
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* Google Drive Connection Card */}
            <div className="p-5 rounded-2xl liquid-glass flex flex-col gap-y-4">
                <div className="flex-center-between gap-x-3">
                    <div className="flex items-start gap-x-3">
                        <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                            <HardDriveIcon className="size-5" />
                        </div>
                        <div className="flex flex-col gap-y-0.5">
                            <BetterTypography variant="sm" weight="semibold">
                                {isConnected ? 'Google Drive Account' : 'Connect Google Drive'}
                            </BetterTypography>
                            <BetterTypography variant="xs" className="text-muted-foreground">
                                {isConnected
                                    ? 'Switch accounts or refresh your Google authorization below.'
                                    : 'Sign in with Google to automatically sync your workspace across Chrome, Firefox, and all your computers.'}
                            </BetterTypography>
                        </div>
                    </div>

                    {isConnected && <CheckCircle2 className="size-5 text-success shrink-0" />}
                </div>

                <div className="flex flex-col gap-y-2.5">
                    <Button
                        variant={isConnected ? 'primary' : 'primary-active'}
                        size="md"
                        onClick={handleConnectGoogleDrive}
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
                            {isConnecting
                                ? 'Connecting...'
                                : isConnected
                                    ? 'Reconnect Google Drive'
                                    : 'Continue with Google Drive'}
                        </BetterTypography>
                    </Button>

                    {defaultGoogleClientId && (
                        <button
                            type="button"
                            onClick={() => setShowCustomClientId((v) => !v)}
                            className="text-xs text-muted-foreground hover:text-foreground transition-colors text-left cursor-pointer w-fit"
                        >
                            {showCustomClientId
                                ? 'Hide custom OAuth Client ID'
                                : 'Use a custom OAuth Client ID'}
                        </button>
                    )}

                    {showCustomClientId && (
                        <div className="pt-2 border-t border-border/40 flex flex-col gap-y-2">
                            <TextInput
                                value={gdriveClientId}
                                onChange={(e) => setGdriveClientId(e.target.value)}
                                placeholder="1234567890-xxxxx.apps.googleusercontent.com"
                            />
                            {redirectUri && (
                                <ClickToCopy
                                    text={redirectUri}
                                    label="Copy OAuth Redirect URI"
                                    className="w-full justify-between"
                                />
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Optional End-to-End Encryption */}
            <div className="p-4 rounded-2xl liquid-glass flex flex-col gap-y-3">
                <div className="flex-center-between gap-x-4">
                    <div className="flex items-start gap-x-2.5">
                        <LockIcon className="size-4 text-primary shrink-0 mt-0.5" />
                        <div className="flex flex-col gap-y-0.5">
                            <BetterTypography variant="sm" weight="semibold">
                                Password Encryption (Optional)
                            </BetterTypography>
                            <BetterTypography variant="xs" className="text-muted-foreground">
                                Encrypt your synced data with a passphrase using AES-256-GCM before uploading to Google Drive. Use the same passphrase on all your devices.
                            </BetterTypography>
                        </div>
                    </div>
                    <Toggle
                        size="md"
                        checked={encryptionEnabled}
                        onCheckedChange={setEncryptionEnabled}
                    />
                </div>

                {(encryptionEnabled || config.encryptionEnabled) && (
                    <div className="flex flex-col gap-y-3 pt-2 border-t border-border/40">
                        {encryptionEnabled && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div className="flex flex-col gap-y-1">
                                    <BetterTypography variant="xs" weight="medium">
                                        Passphrase
                                    </BetterTypography>
                                    <TextInput
                                        type={showPassphrase ? 'text' : 'password'}
                                        value={passphrase}
                                        onChange={(e) => setPassphrase(e.target.value)}
                                        placeholder="Minimum 8 characters"
                                        className="pr-10"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setShowPassphrase((v) => !v)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                                            aria-label={showPassphrase ? 'Hide passphrase' : 'Show passphrase'}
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
                                        type={showPassphrase ? 'text' : 'password'}
                                        value={passphraseConfirm}
                                        onChange={(e) => setPassphraseConfirm(e.target.value)}
                                        placeholder="Re-enter passphrase"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="flex items-center justify-between gap-3">
                            <BetterTypography variant="xs" className="text-muted-foreground">
                                {encryptionEnabled
                                    ? 'Do not lose your passphrase — forgotten passphrases cannot be recovered.'
                                    : 'Click Apply to turn off encryption on your next sync.'}
                            </BetterTypography>
                            <Button
                                variant="primary"
                                size="sm"
                                onClick={handleSaveEncryption}
                                disabled={isSyncRunning}
                            >
                                <BetterTypography variant="xs" weight="medium">
                                    Apply Encryption
                                </BetterTypography>
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
