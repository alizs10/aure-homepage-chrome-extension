import { useState } from "react";
import { BetterTypography } from "@/components/common/BetterTypography";
import Button from "@/components/ui/Button";
import DataBackup from "@/components/settings/components/DataBackup";
import UnlockSyncModal from "@/components/sync/UnlockSyncModal";
import {
  connectGoogleDriveAndSync,
  getDefaultGoogleClientId,
  isEncryptedSyncError,
} from "@/lib/sync";
import { useSettingsStore } from "@/stores";
import { toast } from "@/stores/useToastStore";
import {
  ArrowRightIcon,
  CloudIcon,
  HardDriveIcon,
  Loader2,
  UploadIcon,
} from "lucide-react";

export interface WizardWelcomeProps {
  onStartNew: () => void;
}

export function WizardWelcome({ onStartNew }: WizardWelcomeProps) {
  const [isSyncing, setIsSyncing] = useState(false);
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const hasGoogleClientId = Boolean(getDefaultGoogleClientId());

  const handleWizardGoogleSync = async () => {
    setIsSyncing(true);
    try {
      await connectGoogleDriveAndSync();
      if (useSettingsStore.getState().settings) {
        toast.success("Profile restored from Google Drive!");
      } else {
        toast.info(
          "Google Drive connected! Complete setup to save your first profile.",
        );
      }
    } catch (err) {
      if (isEncryptedSyncError(err)) {
        setUnlockError(
          err instanceof Error
            ? err.message
            : "Remote sync data is encrypted. Enter your sync passphrase to decrypt it.",
        );
        setShowUnlockModal(true);
      } else {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center gap-y-7 max-w-3xl mx-auto w-full h-full py-4 my-auto">
      {/* Header intro */}
      <div className="text-center flex flex-col items-center gap-y-2 max-w-lg">
        <img
          src="/favicon.svg"
          alt="Aure Homepage"
          className="size-12 rounded-2xl mb-1 shadow-xs"
        />
        <BetterTypography variant="xl" weight="bold">
          Welcome to Aure Homepage
        </BetterTypography>
        <BetterTypography variant="sm" className="text-muted-foreground">
          Your personal, fast, and completely private new tab dashboard. Restore
          an existing workspace or start fresh.
        </BetterTypography>
      </div>

      {/* Choice Boxes: Google Drive & Backup */}
      <div
        className={`grid grid-cols-1 ${
          hasGoogleClientId ? "md:grid-cols-2" : "max-w-md"
        } gap-5 w-full`}
      >
        {/* Box 1: Sync from Google Drive */}
        {hasGoogleClientId && (
          <div className="p-6 rounded-3xl liquid-glass border border-border/40 flex flex-col justify-between gap-y-6 h-full">
            <div className="flex flex-col gap-y-3">
              <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <CloudIcon className="size-5" />
              </div>
              <div className="flex flex-col gap-y-1">
                <BetterTypography variant="md" weight="semibold">
                  Sync from Google Drive
                </BetterTypography>
                <BetterTypography
                  variant="xs"
                  className="text-muted-foreground leading-relaxed"
                >
                  Already using Aure on another computer? Sign in with Google to
                  restore and keep your setup synced across devices.
                </BetterTypography>
              </div>
            </div>

            <Button
              variant="primary-active"
              size="md"
              onClick={handleWizardGoogleSync}
              disabled={isSyncing}
              leftIcon={
                isSyncing ? (
                  <Loader2 className="min-w-4 size-4 animate-spin" />
                ) : (
                  <HardDriveIcon className="min-w-4 size-4" />
                )
              }
              className="w-full mt-auto"
            >
              <BetterTypography variant="sm" weight="medium" className="text-nowrap">
                {isSyncing ? "Connecting..." : "Continue with Google Drive"}
              </BetterTypography>
            </Button>
          </div>
        )}

        {/* Box 2: Restore from Backup */}
        <div className="p-6 rounded-3xl liquid-glass border border-border/40 flex flex-col justify-between gap-y-6 h-full">
          <div className="flex flex-col gap-y-3">
            <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
              <UploadIcon className="size-5" />
            </div>
            <div className="flex flex-col gap-y-1">
              <BetterTypography variant="md" weight="semibold">
                Restore from Backup
              </BetterTypography>
              <BetterTypography
                variant="xs"
                className="text-muted-foreground leading-relaxed"
              >
                Import an existing Aure Homepage backup file (.json) to
                instantly restore all your bookmarks, notes, widgets, and
                settings.
              </BetterTypography>
            </div>
          </div>

          <DataBackup
            showExport={false}
            triggerOnly
            importLabel="Restore from Backup"
            importButtonVariant="primary"
            importButtonSize="md"
            importButtonClassName="w-full mt-auto"
            importLabelWeight="medium"
          />
        </div>
      </div>

      {/* Create New Profile action below cards */}
      <Button
        variant="ghost"
        size="md"
        onClick={onStartNew}
        rightIcon={<ArrowRightIcon className="size-4" />}
        className="text-muted-foreground hover:text-foreground"
      >
        <BetterTypography variant="sm" weight="medium">
          or create a new profile
        </BetterTypography>
      </Button>

      <UnlockSyncModal
        open={showUnlockModal}
        onClose={() => setShowUnlockModal(false)}
        initialError={unlockError}
        onUnlocked={() => {
          if (useSettingsStore.getState().settings) {
            toast.success("Profile restored from Google Drive!");
          } else {
            toast.info(
              "Google Drive connected! Complete setup to save your first profile.",
            );
          }
        }}
      />
    </div>
  );
}
