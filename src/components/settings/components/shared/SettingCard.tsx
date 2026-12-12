import type { ReactNode } from "react";
import { cn } from "@/lib/util";

export interface SettingCardProps {
  children: ReactNode;
  className?: string;
}

export function SettingCard({ children, className }: SettingCardProps) {
  return (
    <div className={cn("relative z-0 p-4 rounded-3xl flex flex-col", className)}>
      <div
        aria-hidden="true"
        className="glass absolute inset-0 -z-10 rounded-[inherit] pointer-events-none"
      />
      {children}
    </div>
  );
}
