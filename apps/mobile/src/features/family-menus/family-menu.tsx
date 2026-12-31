import { useState, type ReactNode } from "react";

import type { ClientMenuDetail, ClientMenuVersion } from "@ampm/core";
import { Stack, Text } from "@ampm/ui";

import { useFootForAnswers } from "@/features/approvals/use-foot-for-answers";
import { comparedVersion } from "@/features/menus/compared-version";
import { ShownPage } from "@/features/shown-versions/shown-page";
import { useAsked } from "@/features/shown-versions/use-asked";
import { VersionBar } from "@/features/shown-versions/version-bar";

import { FUNCTION_OFF, menuLine } from "./family-menus.format";
import { MenuAnswers } from "./menu-answers";
import { MenuCourses } from "./menu-courses";
import { MenuSide } from "./menu-side";

export interface FamilyMenuProps {
  readonly projectId: string;
  readonly menu: ClientMenuDetail;
  readonly onBack: () => void;
  readonly tabBar?: ReactNode;
}

interface VersionProps extends FamilyMenuProps {
  readonly version: ClientMenuVersion;
  readonly onChoose: (versionId: string) => void;
}

/** One version on the page: on a phone the answer stands along the foot, under every dish. */
function MenuVersionPage({ projectId, menu, version, onChoose, onBack, tabBar }: VersionProps) {
  const hasFoot = useFootForAnswers();
  const asked = useAsked(projectId, menu, version);
  const compared = comparedVersion(menu.versions, version);
  const isAskedAtFoot = hasFoot && asked?.isYours === true;
  return (
    <ShownPage
      {...{ projectId, onBack, tabBar }}
      section="menus"
      title={menu.title}
      subtitle={menuLine(menu)}
      backLabel="All menus"
      main={
        <Stack gap={5}>
          <VersionBar
            record={menu}
            version={version}
            onChoose={onChoose}
            instead={menu.function.isOff ? FUNCTION_OFF : undefined}
            testID="menu"
          />
          {version.summary ? <Text>{version.summary}</Text> : null}
          <MenuCourses courses={compared.courses} />
        </Stack>
      }
      side={<MenuSide {...{ projectId, menu, version, compared, isAskedAtFoot }} />}
      foot={
        isAskedAtFoot && asked ? (
          <MenuAnswers version={version} approval={asked.approval} hasNote={false} />
        ) : undefined
      }
      testID="family-menu"
    />
  );
}

/**
 * One menu of the family's (CP-34, AMenu, D-380): the newest version they were shown until another is chosen, dish by
 * dish, with what changed since the one before marked, and their answer.
 *
 *   <FamilyMenu projectId={wedding.id} menu={menu} onBack={back} tabBar={<AppTabBar />} />
 */
export function FamilyMenu(props: FamilyMenuProps) {
  const [chosenId, choose] = useState<string | null>(null);
  const { versions } = props.menu;
  const version = versions.find(({ id }) => id === chosenId) ?? versions[0];
  if (!version) return null;
  return <MenuVersionPage key={version.id} {...props} version={version} onChoose={choose} />;
}
