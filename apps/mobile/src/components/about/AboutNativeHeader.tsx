import type { ReactNode } from "react";
import { useAboutTheme } from "../../lib/about-theme";
import { SettingsNavigationHeader } from "../ui/SettingsNavigationHeader";

export function AboutNativeHeader({
  title,
  onBack,
  right,
}: {
  title: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  const theme = useAboutTheme();

  return (
    <SettingsNavigationHeader
      title={title}
      onBack={onBack}
      right={right}
      backgroundColor={theme.bg}
      borderBottomColor={theme.divider}
    />
  );
}