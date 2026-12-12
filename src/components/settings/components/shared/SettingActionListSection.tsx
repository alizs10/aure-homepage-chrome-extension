import type { ReactNode } from "react";
import { SettingSection } from "./SettingSection";

export interface SettingActionListSectionProps {
  title: string;
  count: number;
  maxCount: number;
  description?: string;
  addAction: ReactNode;
  children: ReactNode;
}

export function SettingActionListSection({
  title,
  count,
  maxCount,
  description,
  addAction,
  children,
}: SettingActionListSectionProps) {
  return (
    <SettingSection
      title={title}
      badge={`${count}/${maxCount}`}
      description={description}
      action={addAction}
    >
      {children}
    </SettingSection>
  );
}
