import { useState, type SyntheticEvent } from "react";
import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { SettingModal, SettingPasswordInput } from "@/components/settings/components/shared";
import {
  reloadAllStoresAfterSync,
  type SyncStrategy,
  updateSyncEncryption,
  verifyAndSaveSyncPassphrase,
} from "@/lib/sync";
import {
  Loader2,
  LockIcon,
} from "lucide-react";

export interface UnlockSyncModalProps {
  open: boolean;
  onClose: (reason?: "cancel" | "success") => void;
  initialError?: string | null;
  strategy?: SyncStrategy;
  verifyOnly?: boolean;
  onUnlocked?: () => void | Promise<void>;
}

function UnlockSyncModalContent({
  onClose,
  initialError = null,
  strategy = "merge",
  verifyOnly = false,
  onUnlocked,
}: Omit<UnlockSyncModalProps, "open">) {
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [isUnlocking, setIsUnlocking] = useState(false);

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!passphrase) {
      setError("Please enter your sync passphrase.");
      return;
    }

    setIsUnlocking(true);
    setError(null);
    try {
      if (verifyOnly) {
        await verifyAndSaveSyncPassphrase(passphrase);
      } else {
        await updateSyncEncryption(true, passphrase, strategy);
        await reloadAllStoresAfterSync();
      }
      setPassphrase("");
      await onUnlocked?.();
      onClose("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsUnlocking(false);
    }
  };

  return (
    <SettingModal
      open
      onClose={() => {
        if (!isUnlocking) onClose("cancel");
      }}
      title="Enter Sync Passphrase"
      className="max-w-md w-full"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-y-4">
        {error && (
          <Typography variant="xs" className="text-destructive">
            {error}
          </Typography>
        )}

        <SettingPasswordInput
          id="unlock-sync-passphrase"
          label="Sync Passphrase"
          autoComplete="current-password"
          autoFocus
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
          placeholder="Enter your encryption passphrase"
        />

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isUnlocking}
            onClick={() => onClose("cancel")}
          >
            <Typography variant="xs" weight="medium">
              Cancel
            </Typography>
          </Button>
          <Button
            type="submit"
            variant="primary-active"
            size="sm"
            disabled={isUnlocking}
            leftIcon={
              isUnlocking ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <LockIcon className="size-3.5" />
              )
            }
          >
            <Typography variant="xs" weight="medium">
              {isUnlocking ? "Unlocking..." : "Unlock & Sync"}
            </Typography>
          </Button>
        </div>
      </form>
    </SettingModal>
  );
}

export default function UnlockSyncModal({
  open,
  ...props
}: UnlockSyncModalProps) {
  if (!open) return null;
  return <UnlockSyncModalContent {...props} />;
}
