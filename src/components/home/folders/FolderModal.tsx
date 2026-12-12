import Favicon from "@/components/common/Favicon";
import { ModalHeader } from "@aure/ui/modal";
import { ModalWrapper } from "@aure/ui/modal";
import type { MouseEvent } from "react";
import type { Website } from "@/features/bookmarks";
import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { isFirefox } from "@/lib/browser";
import { useSettingsStore } from "@/stores";

interface FolderModalProps {
  open: boolean;
  onClose: () => void;
  websites: Website[];
  title: string;
}

export default function FolderModal({
  title,
  websites,
  open,
  onClose,
}: FolderModalProps) {
  const openInNewTab =
    useSettingsStore((state) => state.settings?.open_bookmarks_in_new_tab) ??
    false;

  function stopPropagation(e: MouseEvent<HTMLDivElement>) {
    e.stopPropagation();
  }

  return (
    <ModalWrapper open={open} onClose={onClose}>
      <div
        onClick={stopPropagation}
        className="rounded-3xl glass w-full max-h-[80vh] flex flex-col overflow-hidden"
      >
        <div className="flex-1 min-h-0 overflow-y-scroll scrollbar-none p-3 md:p-5 flex flex-col gap-4">
          <ModalHeader title={`${title}'s Folder`} onClose={onClose} />

        <div className="grid grid-cols-6 gap-2">
          {websites.map((w) => (
            <div
              key={w.id}
              className="flex flex-center flex-col gap-y-1.5 col-span-1 overflow-x-hidden"
            >
              <Button
                href={w.url}
                target={openInNewTab ? "_blank" : undefined}
                rel={openInNewTab ? "noopener noreferrer" : undefined}
                size="icon"
                onClick={onClose}
                variant="primary"
                className="min-w-full w-full h-auto aspect-square group z-30 px-0 rounded-full pointer-events-auto"
              >
                <div
                  className={`transition-transform ${isFirefox ? "duration-0" : "duration-200"} group-hover:rotate-12 h-full aspect-square p-3`}
                >
                  <Favicon className="size-full" url={w.url} />
                </div>
              </Button>

              <Typography
                variant="xxs"
                className="text-center truncate w-full"
              >
                {w.title}
              </Typography>
            </div>
          ))}
          </div>
        </div>
      </div>
    </ModalWrapper>
  );
}
