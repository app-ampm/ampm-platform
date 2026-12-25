import type { ReactNode } from "react";

import type { ClientMenuDetail, ClientMenuVersion } from "@ampm/core";
import { StatusChip } from "@ampm/ui";

import type { ComparedVersion } from "@/features/menus/compared-version";
import { EARLIER, isNewest, standingChip } from "@/features/shown-versions/shown-version.format";
import { VersionTabs } from "@/features/shown-versions/version-tabs";

import { FUNCTION_OFF } from "./family-menus.format";

/* What the phone's page of a menu and the desk's have in common (App-Menu, Portal-Menu, D-380). */

export interface FamilyMenuProps {
  readonly projectId: string;
  readonly menu: ClientMenuDetail;
  readonly onBack: () => void;
  readonly tabBar?: ReactNode;
}

/** The page once it is known which version it shows. */
export interface MenuVersionProps extends FamilyMenuProps {
  /** The one on the page: the newest they were shown, or one before it. */
  readonly version: ClientMenuVersion;
  /** Its dishes beside those of the version they were shown before it. */
  readonly compared: ComparedVersion;
  readonly onChoose: (versionId: string) => void;
}

/** Where the version stands: the day to answer by while it waits for them. */
export function StandingChip({ menu, version }: Pick<MenuVersionProps, "menu" | "version">) {
  const { standing, approval } = menu;
  const placed = { standing, version, answerBy: approval?.answerBy };
  const now = isNewest(menu, version) ? standingChip(placed, new Date()) : EARLIER;
  return <StatusChip {...(menu.function.isOff ? FUNCTION_OFF : now)} testID="menu-standing" />;
}

/** The versions they were shown, to look back at; nothing while there is one. */
export const EarlierVersions = ({ menu, version, onChoose }: MenuVersionProps) =>
  menu.versions.length > 1 ? (
    <VersionTabs versions={menu.versions} version={version} onChoose={onChoose} />
  ) : null;
