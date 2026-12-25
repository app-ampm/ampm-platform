import { useState } from "react";

import { comparedVersion } from "@/features/menus/compared-version";
import { useWindowClass } from "@/navigation/use-window-class";

import { DeskMenu } from "./desk-menu";
import type { FamilyMenuProps } from "./menu-parts";
import { PhoneMenu } from "./phone-menu";

/**
 * One menu of the family's (CP-34, App-Menu and Portal-Menu, D-380): the newest version they were shown until another is
 * chosen, dish by dish, with what changed since the one before in gold, and their answer.
 *
 *   <FamilyMenu projectId={wedding.id} menu={menu} onBack={back} tabBar={<AppTabBar />} />
 */
export function FamilyMenu(props: FamilyMenuProps) {
  const [chosenId, choose] = useState<string | null>(null);
  const { isWide } = useWindowClass();
  const { versions } = props.menu;
  const version = versions.find(({ id }) => id === chosenId) ?? versions[0];
  if (!version) return null;
  const Page = isWide ? DeskMenu : PhoneMenu;
  const compared = comparedVersion(versions, version);
  return <Page key={version.id} {...{ ...props, version, compared }} onChoose={choose} />;
}
