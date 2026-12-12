import { useState } from "react";
import { CheckIcon, CloudDownloadIcon, GitMergeIcon } from "lucide-react";
import { Badge } from "@aure/ui/badge";
import { Button } from "@aure/ui/button";
import { Typography } from "@aure/ui/typography";
import { SettingModal } from "@/components/settings/components/shared";
import type { SyncStrategy } from "@/lib/sync";

export interface ExistingRemoteDataModalProps {
  open: boolean;
  onClose: () => void;
  onSelectStrategy: (strategy: SyncStrategy) => void;
}

const STRATEGY_OPTIONS: {
  id: SyncStrategy;
  title: string;
  description: string;
  recommended?: boolean;
  Icon: typeof CloudDownloadIcon;
}[] = [
  {
    id: "use-remote",
    title: "Use Google Drive data",
    description:
      "Replaces this device's current setup with your Google Drive data. Other devices won't be affected.",
    recommended: true,
    Icon: CloudDownloadIcon,
  },
  {
    id: "merge",
    title: "Merge both",
    description:
      "Combines this device and Google Drive, keeping the most recent changes from each.",
    Icon: GitMergeIcon,
  },
];

export default function ExistingRemoteDataModal({
  open,
  onClose,
  onSelectStrategy,
}: ExistingRemoteDataModalProps) {
  const [selectedStrategy, setSelectedStrategy] =
    useState<SyncStrategy>("use-remote");

  if (!open) return null;

  return (
    <SettingModal
      open
      onClose={onClose}
      title="Existing Google Drive Data Found"
      className="max-w-md w-full"
    >
      <Typography
        variant="xs"
        className="text-muted-foreground leading-relaxed"
      >
        This Google Drive account already has synced Aure Homepage data. Choose
        how you want to set up this device:
      </Typography>

      <div className="flex flex-col gap-2">
        {STRATEGY_OPTIONS.map((option) => {
          const isSelected = selectedStrategy === option.id;
          const Icon = option.Icon;

          return (
            <div
              key={option.id}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={option.title}
              onClick={() => setSelectedStrategy(option.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedStrategy(option.id);
                }
              }}
              className={`${
                isSelected
                  ? "outline-primary"
                  : "outline-transparent hover:outline-primary/50 focus-visible:outline-primary"
              } outline-2 p-1 rounded-[28px] cursor-pointer transition-all`}
            >
              <div className="group relative z-0 p-4 rounded-3xl flex flex-col gap-y-2.5">
                <div
                  aria-hidden="true"
                  className="glass absolute inset-0 -z-10 rounded-[inherit] pointer-events-none"
                />

                <div className="flex items-start justify-between gap-x-3">
                  <div className="flex items-center gap-x-3 min-w-0">
                    <div className="size-10 rounded-full glass-sm flex-center p-2 shrink-0">
                      <Icon className="size-4.5 text-primary" />
                    </div>

                    <div className="flex items-center gap-x-1.5 flex-wrap min-w-0">
                      <Typography variant="sm" weight="semibold">
                        {option.title}
                      </Typography>
                      {option.recommended && (
                        <Badge variant="secondary" size="xs">
                          Recommended
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center">
                    <Button
                      type="button"
                      size="xs"
                      variant={isSelected ? "primary-active" : "ghost"}
                      leftIcon={
                        isSelected ? <CheckIcon className="size-3.5" /> : undefined
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedStrategy(option.id);
                      }}
                    >
                      <Typography variant="xxs">
                        {isSelected ? "Selected" : "Select"}
                      </Typography>
                    </Button>
                  </div>
                </div>

                <Typography
                  variant="xs"
                  className="text-muted-foreground leading-relaxed"
                >
                  {option.description}
                </Typography>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          <Typography variant="xs" weight="medium">
            Cancel
          </Typography>
        </Button>
        <Button
          type="button"
          variant="primary-active"
          size="sm"
          onClick={() => onSelectStrategy(selectedStrategy)}
        >
          <Typography variant="xs" weight="medium">
            Continue
          </Typography>
        </Button>
      </div>
    </SettingModal>
  );
}
