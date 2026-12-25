import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { ScreenHeader } from "@ampm/ui";

import { useIsListed } from "@/navigation/team-look";
import { useWindowClass } from "@/navigation/use-window-class";

export interface SettingsHeaderProps {
  readonly title: string;
  /** One line under the title: what the page is for. */
  readonly subtitle?: string | undefined;
  /** The page's own buttons and search: at the right of the title at a desk, under it on a phone. */
  readonly actions?: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * The top of every settings page. The open menu lists the settings pages itself; where it is folded to
 * icons, and on a phone, the round button goes back to the list of them (`/admin`).
 *
 *   <SettingsHeader title="Rules" subtitle="The limits AMPM works by." />
 */
export function SettingsHeader({ title, subtitle, actions, testID }: SettingsHeaderProps) {
  const router = useRouter();
  const isListed = useIsListed(useWindowClass().isRailExpanded);
  return (
    <ScreenHeader
      title={title}
      subtitle={subtitle}
      onBack={isListed ? undefined : () => router.dismissTo("/admin")}
      backLabel="All settings"
      actions={actions}
      testID={testID}
    />
  );
}
