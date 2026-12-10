import type { EncryptedEnvelope } from './types';

const PBKDF2_ITERATIONS = 310_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

export class SyncEncryptionError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'SyncEncryptionError';
    }
}

export function isEncryptedSyncError(err: unknown): boolean {
    if (err instanceof SyncEncryptionError) return true;
    const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
    return (
        (msg.includes('encrypted') && msg.includes('passphrase')) ||
        msg.includes('failed to decrypt remote sync data')
    );
}

function toBase64(bytes: Uint8Array): string {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.subarray(i, i + chunkSize);
        binary += String.fromCharCode(...chunk);
    }
    return btoa(binary);
}

function fromBase64(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

export function encodeJsonToBytes(value: unknown): Uint8Array {
    return new TextEncoder().encode(JSON.stringify(value));
}

export function decodeBytesToJson<T>(bytes: Uint8Array): T {
    const text = new TextDecoder().decode(bytes);
    return JSON.parse(text) as T;
}

export async function sha256Hex(input: string): Promise<string> {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function importPassphraseKey(passphrase: string): Promise<CryptoKey> {
    if (!passphrase) {
        throw new SyncEncryptionError('Encryption passphrase cannot be empty.');
    }

    return crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(passphrase),
        'PBKDF2',
        false,
        ['deriveKey']
    );
}

async function deriveAesKey(
    passphraseOrKey: string | CryptoKey,
    salt: Uint8Array,
    iterations: number,
    usage: KeyUsage[]
): Promise<CryptoKey> {
    const keyMaterial =
        typeof passphraseOrKey === 'string'
            ? await importPassphraseKey(passphraseOrKey)
            : passphraseOrKey;

    const saltBuffer = new Uint8Array(salt).buffer;

    return crypto.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt: saltBuffer,
            iterations,
            hash: 'SHA-256',
        },
        keyMaterial,
        {
            name: 'AES-GCM',
            length: 256,
        },
        false,
        usage
    );
}

export function isEncryptedEnvelope(value: unknown): value is EncryptedEnvelope {
    return (
        typeof value === 'object' &&
        value !== null &&
        (value as EncryptedEnvelope).aureEncrypted === true &&
        (value as EncryptedEnvelope).version === 1 &&
        (value as EncryptedEnvelope).alg === 'AES-GCM'
    );
}

export async function encryptBytes(
    plainBytes: Uint8Array,
    passphraseOrKey: string | CryptoKey
): Promise<Uint8Array> {
    if (!passphraseOrKey) {
        throw new SyncEncryptionError('Encryption passphrase cannot be empty.');
    }

    const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const key = await deriveAesKey(passphraseOrKey, salt, PBKDF2_ITERATIONS, ['encrypt']);

    const plainBuffer = new Uint8Array(plainBytes).buffer;
    const cipherBuffer = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: new Uint8Array(iv).buffer },
        key,
        plainBuffer
    );

    const envelope: EncryptedEnvelope = {
        aureEncrypted: true,
        version: 1,
        alg: 'AES-GCM',
        kdf: 'PBKDF2-SHA256',
        iterations: PBKDF2_ITERATIONS,
        salt: toBase64(salt),
        iv: toBase64(iv),
        ciphertext: toBase64(new Uint8Array(cipherBuffer)),
    };

    return encodeJsonToBytes(envelope);
}

export async function decryptBytes(
    bytes: Uint8Array,
    passphraseOrKey?: string | CryptoKey
): Promise<Uint8Array> {
    let parsed: unknown;
    try {
        parsed = decodeBytesToJson<unknown>(bytes);
    } catch {
        throw new SyncEncryptionError('Remote sync payload is not valid JSON.');
    }

    if (!isEncryptedEnvelope(parsed)) {
        // Unencrypted payload
        return bytes;
    }

    if (!passphraseOrKey) {
        throw new SyncEncryptionError(
            'Remote sync data is encrypted. Enter your sync passphrase to decrypt it.'
        );
    }

    try {
        const salt = fromBase64(parsed.salt);
        const iv = fromBase64(parsed.iv);
        const ciphertext = fromBase64(parsed.ciphertext);
        const key = await deriveAesKey(
            passphraseOrKey,
            salt,
            parsed.iterations || PBKDF2_ITERATIONS,
            ['decrypt']
        );

        const plainBuffer = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: new Uint8Array(iv).buffer },
            key,
            new Uint8Array(ciphertext).buffer
        );

        return new Uint8Array(plainBuffer);
    } catch {
        throw new SyncEncryptionError(
            'Failed to decrypt remote sync data. Verify that your sync passphrase matches your other devices.'
        );
    }
}
