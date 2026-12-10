import type { MouseEvent } from "react";
import { BetterTypography } from "@/components/common/BetterTypography";
import Button from "@/components/ui/Button";
import ModalHeader from "@/components/ui/modal/ModalHeader";
import ModalWrapper from "@/components/ui/modal/ModalWrapper";
import type { SyncStrategy } from "@/lib/sync";

export interface ExistingRemoteDataModalProps {
  open: boolean;
  onClose: () => void;
  onSelectStrategy: (strategy: SyncStrategy) => void;
}

export default function ExistingRemoteDataModal({
  open,
  onClose,
  onSelectStrategy,
}: ExistingRemoteDataModalProps) {
  if (!open) return null;

  const stopPropagation = (e: MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
  };

  return (
    <ModalWrapper open onClose={onClose}>
      <div
        onClick={stopPropagation}
        className="rounded-3xl liquid-glass p-4 md:p-6 flex flex-col gap-4 w-full max-w-md"
      >
        <ModalHeader
          title="Existing Google Drive Data Found"
          onClose={onClose}
        />

        <BetterTypography
          variant="xs"
          className="text-muted-foreground leading-relaxed"
        >
          This Google Drive account already has synced Aure Homepage data. How
          would you like to proceed?
        </BetterTypography>

        <div className="flex flex-col gap-2.5">
          <Button
            variant="primary-active"
            size="md"
            onClick={() => onSelectStrategy("use-remote")}
            className="w-full justify-start text-left h-auto py-3"
          >
            <div className="flex flex-col gap-y-0.5">
              <BetterTypography variant="sm" weight="semibold">
                Use Google Drive data (Recommended)
              </BetterTypography>
              <BetterTypography
                variant="xs"
                className="opacity-80 font-normal"
              >
                Replaces this device&apos;s current setup with your Google Drive
                data. Other devices won&apos;t be affected.
              </BetterTypography>
            </div>
          </Button>

          <Button
            variant="primary"
            size="md"
            onClick={() => onSelectStrategy("merge")}
            className="w-full justify-start text-left h-auto py-3"
          >
            <div className="flex flex-col gap-y-0.5">
              <BetterTypography variant="sm" weight="semibold">
                Merge both
              </BetterTypography>
              <BetterTypography
                variant="xs"
                className="text-muted-foreground font-normal"
              >
                Combines this device and Google Drive, keeping the most recent
                changes from each.
              </BetterTypography>
            </div>
          </Button>
        </div>
      </div>
    </ModalWrapper>
  );
}
