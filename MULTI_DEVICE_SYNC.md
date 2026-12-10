# Multi-Device Sync Architecture & Setup Guide

This document describes the privacy-first, zero-server multi-device sync system implemented on branch `feature/multi-device-sync` for **Aure Homepage** (Chrome & Firefox MV3).

---

## 1. Overview & Privacy Guarantees

Previously, Aure Homepage only supported manual full-snapshot JSON export/import ([`src/lib/backup.ts`](src/lib/backup.ts)), which overwrote existing data on restore and could not reconcile edits across multiple devices.

The new sync system provides automatic, conflict-safe multi-device synchronization while preserving Aure's strict privacy model:

- **Zero Aure servers:** No user data, tokens, or telemetry ever pass through or are stored on Aure-controlled servers.
- **User-owned storage:** Data syncs directly between the user's browser and **their own Google Drive** inside the isolated, hidden **`appDataFolder`** (`https://www.googleapis.com/auth/drive.appdata`). Aure cannot view or access any other files in the user's Drive.
- **Optional End-to-End Encryption (E2EE):** Users can optionally set a sync passphrase to encrypt all state and wallpaper payloads client-side with **AES-256-GCM** before upload.
- **Cross-browser support:** Works across Google Chrome, Chromium-based browsers, and Mozilla Firefox.

---

## 2. How It Works Under the Hood

### 2.1 Local Change Tracking (`syncRecords` + `aure_settings_meta`)
- **IndexedDB (`newtab-db` v17)** ([`src/lib/db.ts`](src/lib/db.ts)): Added a `syncRecords` table (`[table+localKey], syncId, table, updatedAt, deletedAt`).
- **Automatic Dexie hooks** ([`src/lib/sync/tracker.ts`](src/lib/sync/tracker.ts)): `creating`, `updating`, and `deleting` hooks across all 13 synced tables (`wallpapers`, `moods`, `pets`, `calendar`, `notes`, `favorites`, `folders`, `routines`, `counters`, `progresses`, `progressLabels`, `pomodoroHistory`, `pomodoroTasks`) automatically:
  - Assign a stable UUID `syncId` to every record (reusing `Wallpaper.id` for wallpapers).
  - Track `updatedAt` timestamps and record soft-delete tombstones (`deletedAt`) when items are deleted so deletions propagate across devices.
  - Run metadata updates in a queued post-write operation so existing store transactions never fail with IndexedDB store-scoping errors.
  - Notify the background script (`SYNC_SCHEDULE_DEBOUNCED`) when sync is enabled.
- **Per-key Settings timestamps** ([`src/stores/settings.store.ts`](src/stores/settings.store.ts)): Every `save()` / `update()` records per-key timestamps in `browser.storage.local` under `aure_settings_meta` ([`src/constants/storage_keys.ts`](src/constants/storage_keys.ts)).

### 2.2 Two-Tier Payload Separation
To avoid re-uploading multi-megabyte base64 custom wallpapers on every small edit:
1. **`aure-state.json`**: Contains `settings` (with per-key timestamps), the 12 structured Dexie tables, and lightweight wallpaper metadata (`syncId`, `name`, `variantNames`, and `SHA-256` hashes of `light`/`dark` variants).
2. **`aure-wallpaper-<id>.json`**: Each custom wallpaper's binary Data URL payload is uploaded once and fetched by another device only when missing or when its SHA-256 hash changed.

Device-local / ephemeral data (`aure_ip_data`, `cachedFavicons`, and `pomodoroActiveState`) is excluded from sync.

### 2.3 Conflict-Safe Merge Engine
Implemented in [`src/lib/sync/merge-pure.ts`](src/lib/sync/merge-pure.ts) and [`src/lib/sync/merge.ts`](src/lib/sync/merge.ts):
- **Settings:** Merged **per top-level key** using `aure_settings_meta` timestamps (e.g., changing `theme` on Device A does not overwrite a `widget_layout` change on Device B).
- **Structured tables:** Merged per `syncId` using Last-Write-Wins (`updatedAt`), respecting `deletedAt` tombstones and compacting expired tombstones older than **60 days**.
- **ID collision & foreign-key resolution:** Auto-increment and `Date.now()` local numeric IDs are mapped cleanly per device via `syncRecords`, and `pomodoroHistory.taskId` references are remapped across devices using `taskSyncId`.
- **Schema version guard:** Blocks pulling remote payloads created by a newer extension `schemaVersion` until the local extension is updated.

### 2.4 Optional Client-Side Encryption
Implemented in [`src/lib/sync/crypto.ts`](src/lib/sync/crypto.ts) and [`src/lib/sync/keystore.ts`](src/lib/sync/keystore.ts) using the browser's built-in Web Crypto API:
- Key derivation: `PBKDF2-SHA256` (310,000 iterations, random 16-byte salt).
- Cipher: `AES-256-GCM` (random 12-byte IV per upload) wrapped in an `EncryptedEnvelope`.
- Local key storage: The passphrase is imported once into a **non-extractable** PBKDF2 `CryptoKey` (`extractable: false`) stored in a dedicated IndexedDB keystore (`aure-sync-keystore`), so the plaintext passphrase is never written to `browser.storage.local` or exposed in the UI.
- Safe passphrase updates & unlocking: [`updateSyncEncryption`](src/lib/sync/engine.ts) decrypts remote state with the previous key (falling back to the newly entered key if another device rotated the passphrase) before re-encrypting `aure-state.json` and active wallpaper blobs. Disconnecting or resetting settings deletes the stored `CryptoKey`.

### 2.5 Background Scheduling & Live Tab Refresh
- **Background worker** ([`src/background.ts`](src/background.ts)): Runs periodic sync via `browser.alarms` (default: every 15 minutes), debounced sync (~9s after local edits), startup sync (throttled), and on-demand `SYNC_NOW` requests, guarded by `navigator.locks` single-flight locking in [`src/lib/sync/engine.ts`](src/lib/sync/engine.ts).
- **Live UI reload** ([`src/lib/sync/reload.ts`](src/lib/sync/reload.ts), [`src/AppLoader.tsx`](src/AppLoader.tsx)): When background sync applies remote changes, it broadcasts `SYNC_DATA_APPLIED` over `BroadcastChannel('aure_sync')` so all open tabs refresh their Zustand stores without forcing a page reload.

### 2.6 Non-Destructive Backup Merging
[`src/lib/backup.ts`](src/lib/backup.ts) and [`src/components/settings/components/DataBackup.tsx`](src/components/settings/components/DataBackup.tsx) now also include a **Merge Backup** option powered by the same merge engine, alongside the existing **Import Data** (full replace) flow.

---

## 3. User Flow

1. **First Device / New Setup (Welcome Wizard):**
   - On the Welcome Wizard ([`src/components/wizard/components/WizardWelcome.tsx`](src/components/wizard/components/WizardWelcome.tsx)), choose **Sync from Google Drive**, **Restore from Backup**, or **or create a new profile** below.
   - If the remote Google Drive data is encrypted, [`UnlockSyncModal`](src/components/sync/UnlockSyncModal.tsx) prompts for the sync passphrase immediately and restores your profile.
2. **Connecting from Settings → Sync:**
   - Open **Settings → Sync** ([`src/components/settings/components/tabs-details/sync-tab-details/SyncTabDetails.tsx`](src/components/settings/components/tabs-details/sync-tab-details/SyncTabDetails.tsx)) and click **Continue with Google Drive**.
   - If Google Drive already contains `aure-state.json`, encrypted data is unlocked first via [`UnlockSyncModal`](src/components/sync/UnlockSyncModal.tsx), then [`ExistingRemoteDataModal`](src/components/sync/ExistingRemoteDataModal.tsx) lets you choose **Use Google Drive data (Recommended)** (replace local) or **Merge both**.
   - Configure **Automatic Background Sync** (and **Sync Frequency** `5m`, `15m`, `30m`, `60m` when enabled; **Sync Now** also works manually when automatic sync is paused) and **Password Encryption (Optional)**.
3. **Additional Devices (Chrome or Firefox):**
   - Sign in with Google on the Welcome Wizard (or **Settings → Sync**) and enter your passphrase if encrypted. Existing settings, bookmarks, widgets, and custom wallpapers are pulled and restored automatically.

---

## 4. Developer Setup: Google Cloud OAuth

Authentication uses serverless OAuth 2.0 Implicit Grant (`response_type=token`) via `browser.identity.launchWebAuthFlow` ([`src/lib/sync/providers/gdrive.ts`](src/lib/sync/providers/gdrive.ts)) so no `client_secret` or backend token-exchange proxy is needed. Expired tokens are silently refreshed with `prompt=none` when possible.

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project and enable the **Google Drive API**.
2. Configure the **OAuth consent screen** (External) and add the `https://www.googleapis.com/auth/drive.appdata` scope.
   - While in **Testing** mode, add test Gmail accounts under **Test users** (up to 100 users).
   - Before publishing broadly, complete Google's standard OAuth verification for the `drive.appdata` sensitive scope.
3. Create an OAuth 2.0 Client ID (**Application type: `Web application`**) and set `VITE_GOOGLE_CLIENT_ID=<your-client-id>` in `.env`.
4. Add your extension's redirect URIs (`browser.identity.getRedirectURL('oauth2')`) under **Authorized redirect URIs**:
   - **Chrome** (pinned via `key` in [`manifest.config.ts`](manifest.config.ts)): `https://clbjnlnmebebcfdfkgcioninpeaakpbl.chromiumapp.org/oauth2`
   - **Firefox**: Load the extension, open the extension's background/page DevTools console, and run `browser.identity.getRedirectURL('oauth2')` (`https://<hash>.extensions.allizom.org/oauth2`).

---

## 5. Files Added & Modified

### Added
- `src/lib/sync/types.ts` — Sync schemas, config/status types, and `SyncProvider` contract
- `src/lib/sync/tracker.ts` — Dexie `creating`/`updating`/`deleting` hooks and initial metadata seeding
- `src/lib/sync/crypto.ts` — Web Crypto `PBKDF2` + `AES-256-GCM` encryption, `SHA-256` hashing, and `isEncryptedSyncError`
- `src/lib/sync/keystore.ts` — Dedicated IndexedDB keystore (`aure-sync-keystore`) for non-extractable `CryptoKey` storage
- `src/lib/sync/merge-pure.ts` — Pure LWW state merge and tombstone compaction logic
- `src/lib/sync/merge.ts` — Local state snapshot builder and atomic Dexie apply logic
- `src/lib/sync/providers/gdrive.ts` — Google Drive `appDataFolder` REST v3 + OAuth2 `launchWebAuthFlow` provider
- `src/lib/sync/engine.ts` — Single-flight sync orchestrator, abort/reset-epoch guards, and status/config persistence
- `src/lib/sync/reload.ts` — Cross-tab Zustand store reloader and background sync trigger
- `src/lib/sync/actions.ts` — Shared connect-and-sync, remote-check, and passphrase verification workflows
- `src/lib/sync/index.ts` — Barrel exports
- `src/components/sync/UnlockSyncModal.tsx` — Passphrase unlock modal shared by Wizard and Settings
- `src/components/sync/ExistingRemoteDataModal.tsx` — Existing remote data conflict choice modal (**Use Google Drive data** vs **Merge both**)
- `src/components/settings/components/tabs-details/sync-tab-details/SyncTabDetails.tsx` — Settings Sync tab UI
- `tests/sync.test.ts` — Unit tests for encryption and merge logic

### Modified
- `manifest.base.json` — Added `"identity"` permission and optional Google Drive API/Auth origins
- `src/lib/browser/permissions.ts` — Added `gdrive-sync` optional host permission entry
- `src/constants/storage_keys.ts` — Added `SYNC_STORAGE_KEYS`
- `src/lib/db.ts` — Upgraded Dexie schema to v17 (`syncRecords`) and registered sync hooks
- `src/stores/settings.store.ts` — Tracked per-key settings timestamps (`aure_settings_meta`)
- `src/background.ts` — Added periodic/debounced/startup sync alarms and runtime message handlers
- `src/AppLoader.tsx` — Subscribed to `SYNC_DATA_APPLIED` and triggered throttled startup sync
- `src/lib/backup.ts` & `src/components/settings/components/DataBackup.tsx` — Preserved sync metadata on restore and added **Merge Backup**
- `src/components/settings/constants/tabs.ts` & `src/components/settings/components/TabDetails.tsx` — Registered the **Sync** settings tab
- `src/components/settings/components/tabs-details/privacy-tab-details/PrivacyTabDetails.tsx` — Documented optional `identity` permission
- `src/components/wizard/components/WizardWelcome.tsx` — Added **Sync from Google Drive** onboarding card

---

## 6. Verification

- `bun test` (`tests/sync.test.ts`): **8 passed, 0 failed** (15 assertions covering AES-GCM roundtrip, wrong/missing passphrase rejection, plaintext passthrough, per-key settings merge, tombstone propagation & 60-day compaction, wallpaper hash diffing, and schema version guard).
- `bun run lint`: **0 errors**.
- `bun run build` (`tsc -b && bun run build:chrome && bun run build:firefox`): **Succeeded** for both Chrome and Firefox targets.
