import browser from 'webextension-polyfill';
import { SYNC_STORAGE_KEYS } from '@/constants/storage_keys';
import { checkHostPermissions } from '@/lib/browser/permissions';
import type {
    GoogleDriveConfig,
    RemoteFileResult,
    SyncConfig,
    SyncProvider,
} from '../types';

export const GDRIVE_HOST_ORIGINS = [
    'https://www.googleapis.com/*',
    'https://accounts.google.com/*',
];

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const STATE_FILE_NAME = 'aure-state.json';
const WALLPAPER_PREFIX = 'aure-wallpaper-';

function randomStateToken(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    let binary = '';
    for (const b of bytes) {
        binary += String.fromCharCode(b);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function getDefaultGoogleClientId(): string {
    return (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || '';
}

export async function authorizeGoogleDrive(
    clientId: string,
    interactive = true,
    loginHint?: string
): Promise<GoogleDriveConfig> {
    if (!clientId.trim()) {
        throw new Error('A Google OAuth Client ID is required to connect Google Drive.');
    }

    const hasPerm = await checkHostPermissions(GDRIVE_HOST_ORIGINS);
    if (!hasPerm) {
        throw new Error('Host permissions for Google Drive APIs must be granted first.');
    }

    const redirectUri = browser.identity.getRedirectURL('oauth2');
    const state = randomStateToken();

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', clientId.trim());
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'token');
    authUrl.searchParams.set('scope', DRIVE_SCOPE);
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('prompt', interactive ? 'select_account' : 'none');
    if (!interactive && loginHint) {
        authUrl.searchParams.set('login_hint', loginHint);
    }

    const callbackUrl = await browser.identity.launchWebAuthFlow({
        url: authUrl.toString(),
        interactive,
    });

    if (!callbackUrl) {
        throw new Error('Google sign-in was cancelled.');
    }

    const callbackParsed = new URL(callbackUrl);
    const hashParams = new URLSearchParams(callbackParsed.hash.replace(/^#/, ''));
    const queryParams = callbackParsed.searchParams;

    const returnedState = hashParams.get('state') ?? queryParams.get('state');
    if (returnedState !== state) {
        throw new Error('OAuth state mismatch during Google sign-in.');
    }

    const error = hashParams.get('error') ?? queryParams.get('error');
    if (error) {
        throw new Error(`Google sign-in error: ${error}`);
    }

    const accessToken = hashParams.get('access_token');
    if (!accessToken) {
        throw new Error('No access token returned by Google.');
    }

    const expiresInSec = Number(hashParams.get('expires_in') ?? '3600');
    const expiresAt = Date.now() + (Number.isFinite(expiresInSec) ? expiresInSec : 3600) * 1000;

    let accountEmail: string | undefined;
    try {
        const aboutRes = await fetch(
            'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',
            { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (aboutRes.ok) {
            const about = (await aboutRes.json()) as { user?: { emailAddress?: string } };
            accountEmail = about.user?.emailAddress;
        }
    } catch {
        // Optional metadata
    }

    return {
        clientId: clientId.trim(),
        accessToken,
        expiresAt,
        accountEmail,
    };
}

export class GoogleDriveSyncProvider implements SyncProvider {
    readonly id = 'gdrive' as const;
    private config: GoogleDriveConfig;
    private signal?: AbortSignal;

    constructor(config: GoogleDriveConfig, signal?: AbortSignal) {
        this.config = { ...config };
        this.signal = signal;
    }

    private async persistTokens() {
        const stored = await browser.storage.local.get(SYNC_STORAGE_KEYS.syncConfig);
        const current = stored[SYNC_STORAGE_KEYS.syncConfig] as SyncConfig | undefined;
        if (current) {
            await browser.storage.local.set({
                [SYNC_STORAGE_KEYS.syncConfig]: {
                    ...current,
                    gdrive: this.config,
                },
            });
        }
    }

    private async getValidAccessToken(forceRefresh = false): Promise<string> {
        const hasPerm = await checkHostPermissions(GDRIVE_HOST_ORIGINS);
        if (!hasPerm) {
            throw new Error(
                'Google Drive permissions are not granted. Re-enable them in Privacy or Sync settings.'
            );
        }

        if (
            !forceRefresh &&
            this.config.accessToken &&
            this.config.expiresAt &&
            Date.now() < this.config.expiresAt - 60_000
        ) {
            return this.config.accessToken;
        }

        try {
            const renewed = await authorizeGoogleDrive(
                this.config.clientId,
                false,
                this.config.accountEmail
            );
            this.config = {
                ...this.config,
                ...renewed,
                accountEmail: renewed.accountEmail ?? this.config.accountEmail,
            };
            await this.persistTokens();
            return renewed.accessToken!;
        } catch {
            throw new Error(
                'Google Drive session expired. Open Sync settings and click "Reconnect".'
            );
        }
    }

    private async fetchWithAuth(input: string, init?: RequestInit): Promise<Response> {
        if (this.signal?.aborted) {
            throw new DOMException('Sync aborted', 'AbortError');
        }

        const token = await this.getValidAccessToken(false);
        const signal = init?.signal ?? this.signal;
        const res = await fetch(input, {
            ...init,
            signal,
            headers: {
                ...(init?.headers ?? {}),
                Authorization: `Bearer ${token}`,
            },
        });

        if (res.status === 401) {
            const freshToken = await this.getValidAccessToken(true);
            return fetch(input, {
                ...init,
                signal,
                headers: {
                    ...(init?.headers ?? {}),
                    Authorization: `Bearer ${freshToken}`,
                },
            });
        }

        return res;
    }

    private async findAppDataFile(name: string): Promise<{ id: string; modifiedTime?: string } | null> {
        const url = new URL('https://www.googleapis.com/drive/v3/files');
        url.searchParams.set('spaces', 'appDataFolder');
        url.searchParams.set('fields', 'files(id,name,modifiedTime)');
        url.searchParams.set('q', `name = '${name.replace(/'/g, "\\'")}' and trashed = false`);
        url.searchParams.set('pageSize', '1');

        const res = await this.fetchWithAuth(url.toString());
        if (!res.ok) {
            throw new Error(`Google Drive list failed (${res.status}).`);
        }

        const data = (await res.json()) as { files?: Array<{ id: string; modifiedTime?: string }> };
        return data.files?.[0] ?? null;
    }

    private async upsertAppDataFile(name: string, bytes: Uint8Array): Promise<{ etag?: string }> {
        const existing = await this.findAppDataFile(name);

        const boundary = `aure_boundary_${Date.now()}`;
        const metadata = existing
            ? { name }
            : { name, parents: ['appDataFolder'] };

        const preamble = new TextEncoder().encode(
            `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n`
        );
        const epilogue = new TextEncoder().encode(`\r\n--${boundary}--`);

        const body = new Uint8Array(preamble.length + bytes.length + epilogue.length);
        body.set(preamble, 0);
        body.set(bytes, preamble.length);
        body.set(epilogue, preamble.length + bytes.length);

        const endpoint = existing
            ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existing.id)}?uploadType=multipart&fields=id,modifiedTime`
            : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime';

        const res = await this.fetchWithAuth(endpoint, {
            method: existing ? 'PATCH' : 'POST',
            headers: {
                'Content-Type': `multipart/related; boundary=${boundary}`,
            },
            body: body.buffer,
        });

        if (!res.ok) {
            throw new Error(`Google Drive upload failed (${res.status}).`);
        }

        const result = (await res.json()) as { modifiedTime?: string };
        return { etag: result.modifiedTime };
    }

    async testConnection(): Promise<{ ok: boolean; details?: string }> {
        const res = await this.fetchWithAuth(
            'https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&pageSize=1&fields=files(id)'
        );
        if (!res.ok) {
            return { ok: false, details: `Google Drive returned ${res.status}.` };
        }
        return {
            ok: true,
            details: this.config.accountEmail
                ? `Connected as ${this.config.accountEmail}.`
                : 'Connected to Google Drive App Data folder.',
        };
    }

    async pullState(): Promise<RemoteFileResult | null> {
        const file = await this.findAppDataFile(STATE_FILE_NAME);
        if (!file) return null;

        const res = await this.fetchWithAuth(
            `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`
        );
        if (!res.ok) {
            throw new Error(`Google Drive download failed (${res.status}).`);
        }

        return {
            bytes: new Uint8Array(await res.arrayBuffer()),
            etag: file.modifiedTime,
        };
    }

    async pushState(bytes: Uint8Array): Promise<{ etag?: string }> {
        return this.upsertAppDataFile(STATE_FILE_NAME, bytes);
    }

    async pullBlob(key: string): Promise<Uint8Array | null> {
        const file = await this.findAppDataFile(`${WALLPAPER_PREFIX}${key}.json`);
        if (!file) return null;

        const res = await this.fetchWithAuth(
            `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`
        );
        if (!res.ok) {
            throw new Error(`Failed to download wallpaper blob (${res.status}).`);
        }
        return new Uint8Array(await res.arrayBuffer());
    }

    async pushBlob(key: string, bytes: Uint8Array): Promise<void> {
        await this.upsertAppDataFile(`${WALLPAPER_PREFIX}${key}.json`, bytes);
    }

    async deleteBlob(key: string): Promise<void> {
        const file = await this.findAppDataFile(`${WALLPAPER_PREFIX}${key}.json`);
        if (!file) return;

        const res = await this.fetchWithAuth(
            `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}`,
            { method: 'DELETE' }
        );
        if (!res.ok && res.status !== 404) {
            throw new Error(`Failed to delete wallpaper blob (${res.status}).`);
        }
    }
}
