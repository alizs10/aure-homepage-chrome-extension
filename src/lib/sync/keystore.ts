const DB_NAME = 'aure-sync-keystore';
const STORE_NAME = 'keys';
const PASSPHRASE_KEY_ID = 'passphraseKey';

function openKeystoreDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('IndexedDB is unavailable.'));
            return;
        }
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME);
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('Failed to open keystore DB.'));
    });
}

export async function savePassphraseKey(key: CryptoKey): Promise<void> {
    const db = await openKeystoreDb();
    try {
        await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).put(key, PASSPHRASE_KEY_ID);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error ?? new Error('Failed to save passphrase key.'));
        });
    } finally {
        db.close();
    }
}

export async function loadPassphraseKey(): Promise<CryptoKey | null> {
    if (typeof indexedDB === 'undefined') {
        return null;
    }
    const db = await openKeystoreDb();
    try {
        return await new Promise<CryptoKey | null>((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const req = tx.objectStore(STORE_NAME).get(PASSPHRASE_KEY_ID);
            req.onsuccess = () => resolve((req.result as CryptoKey | undefined) ?? null);
            req.onerror = () => reject(req.error ?? new Error('Failed to load passphrase key.'));
        });
    } finally {
        db.close();
    }
}

export async function deletePassphraseKey(): Promise<void> {
    if (typeof indexedDB === 'undefined') {
        return;
    }
    const db = await openKeystoreDb();
    try {
        await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).delete(PASSPHRASE_KEY_ID);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error ?? new Error('Failed to delete passphrase key.'));
        });
    } finally {
        db.close();
    }
}
