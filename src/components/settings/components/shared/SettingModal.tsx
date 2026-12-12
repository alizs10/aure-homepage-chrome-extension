import type { ReactNode } from "react";
import { ModalHeader, ModalWrapper, type ModalSize } from "@aure/ui/modal";
import { cn } from "@/lib/util";

export interface SettingModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  size?: ModalSize;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

export function SettingModal({
  open,
  onClose,
  title,
  size,
  className,
  bodyClassName,
  children,
}: SettingModalProps) {
  return (
    <ModalWrapper open={open} onClose={onClose} size={size} className={className}>
      <div className="relative z-0 rounded-3xl flex flex-col w-full max-h-[80vh] overflow-hidden">
        <div
          aria-hidden="true"
          className="glass absolute inset-0 -z-10 rounded-[inherit] pointer-events-none"
        />
        <div
          className={cn(
            "flex-1 min-h-0 p-4 sm:p-5 flex flex-col gap-4 overflow-y-auto scrollbar-none",
            bodyClassName,
          )}
        >
          <ModalHeader title={title} onClose={onClose} />
          {children}
        </div>
      </div>
    </ModalWrapper>
  );
}
