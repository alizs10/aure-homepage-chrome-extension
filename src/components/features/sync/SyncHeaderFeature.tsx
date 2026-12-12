import { useEffect, useState } from 'react';
import browser from 'webextension-polyfill';
import { RefreshCwIcon } from 'lucide-react';
import { Button } from '@aure/ui/button';
import { Typography } from '@aure/ui/typography';
import AnimatedHeaderFeature from '@/components/features/AnimatedHeaderFeature';
import { SYNC_STORAGE_KEYS } from '@/constants/storage_keys';
import { DEFAULT_SYNC_STATUS, getSyncStatus, type SyncStatus } from '@/lib/sync';

export default function SyncHeaderFeature() {
    const [status, setStatus] = useState<SyncStatus>(DEFAULT_SYNC_STATUS);

    useEffect(() => {
        let isMounted = true;

        void getSyncStatus().then((st) => {
            if (isMounted) {
                setStatus(st);
            }
        });

        const storageApi =
            typeof browser !== 'undefined' && browser.storage
                ? browser.storage
                : typeof chrome !== 'undefined'
                    ? chrome.storage
                    : null;

        const storageListener = (
            changes: Record<string, { newValue?: unknown }>,
            areaName: string
        ) => {
            if (areaName !== 'local' || !isMounted) return;
            if (SYNC_STORAGE_KEYS.syncStatus in changes) {
                const nextStatus = changes[SYNC_STORAGE_KEYS.syncStatus]?.newValue as
                    | SyncStatus
                    | undefined;
                setStatus(nextStatus ?? DEFAULT_SYNC_STATUS);
            }
        };

        storageApi?.onChanged?.addListener(storageListener);

        const channel =
            typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('aure_sync') : null;

        const channelListener = (event: MessageEvent) => {
            if (!isMounted) return;
            const data = event.data as { type?: string; status?: SyncStatus } | null;
            if (data?.type === 'SYNC_STATUS_UPDATED' && data.status) {
                setStatus(data.status);
            }
        };

        channel?.addEventListener('message', channelListener);

        return () => {
            isMounted = false;
            storageApi?.onChanged?.removeListener(storageListener);
            channel?.removeEventListener('message', channelListener);
            channel?.close();
        };
    }, []);

    return (
        <AnimatedHeaderFeature show={status.state === 'syncing'}>
            <Button
                variant="success-active"
                size="xs"
                tabIndex={-1}
                className="gap-x-1.5 pointer-events-none select-none"
                title="Syncing with Google Drive"
                aria-label="Syncing with Google Drive"
                leftIcon={<RefreshCwIcon className="size-3 animate-spin" />}
            >
                <Typography
                    variant="12"
                    weight="medium"
                    as="span"
                    className="hidden sm:inline text-nowrap"
                >
                    Syncing...
                </Typography>
            </Button>
        </AnimatedHeaderFeature>
    );
}
