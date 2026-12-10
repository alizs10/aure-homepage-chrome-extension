import type { Settings } from '@/types';

export const STRUCTURED_SYNCED_TABLES = [
    'moods',
    'pets',
    'calendar',
    'notes',
    'favorites',
    'folders',
    'routines',
    'counters',
    'progresses',
    'progressLabels',
    'pomodoroHistory',
    'pomodoroTasks',
] as const;

export const SYNCED_TABLES = [
    'wallpapers',
    ...STRUCTURED_SYNCED_TABLES,
] as const;

export type StructuredSyncedTableName = (typeof STRUCTURED_SYNCED_TABLES)[number];
export type SyncedTableName = (typeof SYNCED_TABLES)[number];

export interface SyncRecordMeta {
    table: SyncedTableName;
    localKey: string;
    syncId: string;
    updatedAt: number;
    deletedAt: number | null;
}

export interface SyncedEntityRecord<T = Record<string, unknown>> {
    syncId: string;
    updatedAt: number;
    deletedAt: number | null;
    data: T | null;
    /** Used for pomodoroHistory -> pomodoroTasks foreign key resolution across devices */
    taskSyncId?: string;
}

export interface WallpaperSyncMeta {
    syncId: string;
    name: string;
    description?: string;
    variantNames?: {
        light: string;
        dark: string;
    };
    lightHash?: string;
    darkHash?: string;
    updatedAt: number;
    deletedAt: number | null;
}

export interface WallpaperBlobPayload {
    id: string;
    variants: {
        light?: string;
        dark?: string;
    };
}

export interface SyncStatePayload {
    formatVersion: 1;
    schemaVersion: number;
    exportedAt: number;
    deviceId: string;
    settings: {
        values: Partial<Settings>;
        meta: Record<string, number>;
    } | null;
    tables: Record<StructuredSyncedTableName, SyncedEntityRecord[]>;
    wallpapers: WallpaperSyncMeta[];
}

export interface EncryptedEnvelope {
    aureEncrypted: true;
    version: 1;
    alg: 'AES-GCM';
    kdf: 'PBKDF2-SHA256';
    iterations: number;
    salt: string;
    iv: string;
    ciphertext: string;
}

export type SyncProviderId = 'gdrive';

export interface GoogleDriveConfig {
    clientId: string;
    accessToken?: string;
    expiresAt?: number;
    accountEmail?: string;
}

export interface SyncConfig {
    enabled: boolean;
    provider: SyncProviderId | null;
    autoSyncIntervalMinutes: number; // 0 = manual only
    encryptionEnabled: boolean;
    /** True while waiting for the user to choose 'use-remote' vs 'merge' on initial connect */
    pendingStrategyChoice?: boolean;
    /** True when initial connect found encrypted remote data that must be unlocked before choosing */
    pendingNeedsUnlock?: boolean;
    /** @deprecated Legacy plaintext field migrated automatically to non-extractable CryptoKey in IndexedDB */
    encryptionPassphrase?: string;
    gdrive?: GoogleDriveConfig;
}

export type SyncRunState = 'idle' | 'syncing' | 'success' | 'error';

export interface SyncStatus {
    state: SyncRunState;
    lastSyncedAt: number | null;
    lastAttemptAt: number | null;
    lastError: string | null;
    lastRemoteEtag?: string;
    pendingChanges: boolean;
    lastSummary?: {
        pulled: number;
        pushed: number;
    };
}

export interface RemoteFileResult {
    bytes: Uint8Array;
    etag?: string;
}

export interface SyncProvider {
    readonly id: SyncProviderId;
    testConnection(): Promise<{ ok: boolean; details?: string }>;
    pullState(): Promise<RemoteFileResult | null>;
    pushState(bytes: Uint8Array, expectedEtag?: string): Promise<{ etag?: string }>;
    pullBlob(key: string): Promise<Uint8Array | null>;
    pushBlob(key: string, bytes: Uint8Array): Promise<void>;
    deleteBlob(key: string): Promise<void>;
}
