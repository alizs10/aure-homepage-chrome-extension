import { useState, type MouseEvent, type SyntheticEvent } from "react";
import { BetterTypography } from "@/components/common/BetterTypography";
import Button from "@/components/ui/Button";
import TextInput from "@/components/ui/TextInput";
import ModalHeader from "@/components/ui/modal/ModalHeader";
import ModalWrapper from "@/components/ui/modal/ModalWrapper";
import {
  reloadAllStoresAfterSync,
  type SyncStrategy,
  updateSyncEncryption,
  verifyAndSaveSyncPassphrase,
} from "@/lib/sync";
import {
  EyeIcon,
  EyeOffIcon,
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
  const [showPassphrase, setShowPassphrase] = useState(false);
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

  const stopPropagation = (e: MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
  };

  return (
    <ModalWrapper
      open
      onClose={() => {
        if (!isUnlocking) onClose("cancel");
      }}
    >
      <div
        onClick={stopPropagation}
        className="rounded-3xl liquid-glass p-4 md:p-6 flex flex-col gap-4 w-full max-w-md"
      >
        <ModalHeader
          title="Enter Sync Passphrase"
          onClose={() => {
            if (!isUnlocking) onClose("cancel");
          }}
        />

        <form onSubmit={handleSubmit} className="flex flex-col gap-y-4">
          {error && (
            <BetterTypography variant="xs" className="text-destructive">
              {error}
            </BetterTypography>
          )}

          <div className="flex flex-col gap-y-1.5">
            <BetterTypography variant="xs" weight="medium">
              Sync Passphrase
            </BetterTypography>
            <TextInput
              type={showPassphrase ? "text" : "password"}
              autoComplete="current-password"
              autoFocus
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Enter your encryption passphrase"
              className="pr-10"
            >
              <button
                type="button"
                onClick={() => setShowPassphrase((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label={showPassphrase ? "Hide passphrase" : "Show passphrase"}
              >
                {showPassphrase ? (
                  <EyeOffIcon className="size-4" />
                ) : (
                  <EyeIcon className="size-4" />
                )}
              </button>
            </TextInput>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isUnlocking}
              onClick={() => onClose("cancel")}
            >
              <BetterTypography variant="xs" weight="medium">
                Cancel
              </BetterTypography>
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
              <BetterTypography variant="xs" weight="medium">
                {isUnlocking ? "Unlocking..." : "Unlock & Sync"}
              </BetterTypography>
            </Button>
          </div>
        </form>
      </div>
    </ModalWrapper>
  );
}

export default function UnlockSyncModal({
  open,
  ...props
}: UnlockSyncModalProps) {
  if (!open) return null;
  return <UnlockSyncModalContent {...props} />;
}
