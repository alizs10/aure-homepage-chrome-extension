import { describe, expect, it } from 'bun:test';
import {
    decodeBytesToJson,
    decryptBytes,
    encodeJsonToBytes,
    encryptBytes,
    SyncEncryptionError,
} from '../src/lib/sync/crypto';
import { mergeSyncStates } from '../src/lib/sync/merge-pure';
import {
    STRUCTURED_SYNCED_TABLES,
    type StructuredSyncedTableName,
    type SyncStatePayload,
} from '../src/lib/sync/types';

const CURRENT_SCHEMA_VERSION = 5;

function createEmptyTables(): Record<StructuredSyncedTableName, []> {
    const tables = {} as Record<StructuredSyncedTableName, []>;
    for (const table of STRUCTURED_SYNCED_TABLES) {
        tables[table] = [];
    }
    return tables;
}

function makeState(overrides: Partial<SyncStatePayload> = {}): SyncStatePayload {
    return {
        formatVersion: 1,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        exportedAt: 1000,
        deviceId: 'device-a',
        settings: null,
        tables: createEmptyTables(),
        wallpapers: [],
        ...overrides,
    };
}

describe('sync crypto', () => {
    it('encrypts and decrypts payloads with AES-256-GCM', async () => {
        const original = { hello: 'aure', count: 42 };
        const plainBytes = encodeJsonToBytes(original);
        const encrypted = await encryptBytes(plainBytes, 'super-secret-passphrase');
        const decrypted = await decryptBytes(encrypted, 'super-secret-passphrase');
        expect(decodeBytesToJson<typeof original>(decrypted)).toEqual(original);
    });

    it('rejects wrong passphrase and missing passphrase', async () => {
        const encrypted = await encryptBytes(encodeJsonToBytes({ secret: true }), 'correct-pass');

        await expect(decryptBytes(encrypted)).rejects.toBeInstanceOf(SyncEncryptionError);
        await expect(decryptBytes(encrypted, 'wrong-pass')).rejects.toBeInstanceOf(SyncEncryptionError);
    });

    it('passes through unencrypted JSON payloads untouched', async () => {
        const plain = encodeJsonToBytes({ plain: 123 });
        const out = await decryptBytes(plain, 'any-pass');
        expect(decodeBytesToJson<{ plain: number }>(out)).toEqual({ plain: 123 });
    });
});

describe('mergeSyncStates', () => {
    it('merges settings per-key using timestamps', () => {
        const local = makeState({
            deviceId: 'device-a',
            settings: {
                values: { name: 'Alice', theme: 'dark', accent: 'golden' },
                meta: { name: 100, theme: 300, accent: 100 },
            },
        });
        const remote = makeState({
            deviceId: 'device-b',
            settings: {
                values: { name: 'Alice', theme: 'light', accent: 'ocean' },
                meta: { name: 100, theme: 200, accent: 400 },
            },
        });

        const result = mergeSyncStates(local, remote, CURRENT_SCHEMA_VERSION);
        expect(result.mergedState.settings?.values).toEqual({
            name: 'Alice',
            theme: 'dark', // local newer (300 > 200)
            accent: 'ocean', // remote newer (400 > 100)
        });
        expect(result.localChanged).toBe(true);
        expect(result.remoteChanged).toBe(true);
    });

    it('propagates tombstones and respects newer edits over older deletes', () => {
        const local = makeState({
            deviceId: 'device-a',
            tables: {
                ...createEmptyTables(),
                notes: [
                    { syncId: 'n1', updatedAt: 200, deletedAt: null, data: { id: 1, content: 'old' } },
                    { syncId: 'n2', updatedAt: 500, deletedAt: null, data: { id: 2, content: 'edited' } },
                ],
            },
        });

        const remote = makeState({
            deviceId: 'device-b',
            tables: {
                ...createEmptyTables(),
                notes: [
                    { syncId: 'n1', updatedAt: 400, deletedAt: 400, data: null }, // newer delete wins
                    { syncId: 'n2', updatedAt: 300, deletedAt: 300, data: null }, // older delete loses
                ],
            },
        });

        const result = mergeSyncStates(local, remote, CURRENT_SCHEMA_VERSION, 1000);
        const notesById = new Map(result.mergedState.tables.notes.map((n) => [n.syncId, n]));
        expect(notesById.get('n1')?.deletedAt).toBe(400);
        expect(notesById.get('n2')?.deletedAt).toBeNull();
        expect(notesById.get('n2')?.data).toEqual({ id: 2, content: 'edited' });
    });

    it('compacts tombstones older than 60 days', () => {
        const now = Date.now();
        const expired = now - 61 * 24 * 60 * 60 * 1000;
        const local = makeState({
            tables: {
                ...createEmptyTables(),
                notes: [{ syncId: 'old-del', updatedAt: expired, deletedAt: expired, data: null }],
            },
        });
        const remote = makeState();
        const result = mergeSyncStates(local, remote, CURRENT_SCHEMA_VERSION, now);
        expect(result.mergedState.tables.notes).toEqual([]);
    });

    it('plans wallpaper blob pulls, pushes, and deletions by hash', () => {
        const local = makeState({
            deviceId: 'device-a',
            wallpapers: [
                { syncId: 'wp-local-only', name: 'Local', lightHash: 'h1', updatedAt: 100, deletedAt: null },
                { syncId: 'wp-same', name: 'Same', lightHash: 'h2', updatedAt: 100, deletedAt: null },
                { syncId: 'wp-deleted', name: '', updatedAt: 500, deletedAt: 500 },
            ],
        });

        const remote = makeState({
            deviceId: 'device-b',
            wallpapers: [
                { syncId: 'wp-remote-only', name: 'Remote', lightHash: 'h3', updatedAt: 200, deletedAt: null },
                { syncId: 'wp-same', name: 'Same', lightHash: 'h2', updatedAt: 100, deletedAt: null },
                { syncId: 'wp-deleted', name: 'Old', lightHash: 'h4', updatedAt: 100, deletedAt: null },
            ],
        });

        const result = mergeSyncStates(local, remote, CURRENT_SCHEMA_VERSION, 1000);
        expect(result.wallpapersToPush).toEqual(['wp-local-only']);
        expect(result.wallpapersToPull).toEqual(['wp-remote-only']);
        expect(result.wallpapersToDelete).toEqual(['wp-deleted']);
    });

    it('rejects remote payloads from a newer schema version', () => {
        const local = makeState();
        const remote = makeState({ schemaVersion: CURRENT_SCHEMA_VERSION + 1 });
        expect(() => mergeSyncStates(local, remote, CURRENT_SCHEMA_VERSION)).toThrow(/schema/i);
    });
});
