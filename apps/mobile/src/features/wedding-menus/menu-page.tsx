import { useState } from "react";

import { useShareMenuVersion } from "@ampm/api-client";
import type { MenuDetail, MenuVersion, WeddingProjectStaffView } from "@ampm/core";
import { currentVersionOf } from "@ampm/policy";
import { Callout, cn, Columns, Stack, useLayoutAt } from "@ampm/ui";
import { View } from "react-native";

import { comparedVersion } from "@/features/menus/compared-version";
import { ShareVersionSheet } from "@/features/shown-versions/share-version-sheet";
import { VersionMoveSheet } from "@/features/shown-versions/version-move-sheet";
import { isVersionMove } from "@/features/shown-versions/version-moves";
import { draftOf } from "@/features/shown-versions/version.format";
import { weddingMenusHref } from "@/features/weddings/weddings.format";

import { LineSheet } from "./line-sheet";
import type { MenuAsking } from "./menu-buttons";
import { MenuCourses } from "./menu-courses";
import { MenuFacts } from "./menu-facts";
import { MenuNumbers } from "./menu-numbers";
import { MenuSheet } from "./menu-sheet";
import { MenuWords } from "./menu-words";
import { asksFor, MENU_NOUN, shareBlocker } from "./menus.format";
import { PutAwayNote } from "./put-away-note";
import { useMenuPermissions, type MenuRights } from "./use-menu-permissions";
import { useMenuMoves } from "./use-menu-writes";

export interface MenuPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly menu: MenuDetail;
}

interface OpenProps extends MenuPageProps {
  /** The version that is looked at; null while nobody has written one. */
  readonly version: MenuVersion | null;
  readonly asking: MenuAsking | null;
  readonly onClose: () => void;
  readonly onChoose: (versionId: string) => void;
}

type ShareProps = Pick<OpenProps, "wedding" | "menu" | "asking" | "onClose"> & {
  readonly draft: MenuVersion;
};

/** Shows the draft to the family: made only while there is one. */
function ShareSheet({ wedding, menu, draft, asking, onClose }: ShareProps) {
  const of = { projectId: wedding.id, menuId: menu.id, versionId: draft.id };
  return (
    <ShareVersionSheet
      record={menu}
      draft={draft}
      asks={asksFor(draft)}
      blocker={shareBlocker(menu, draft)}
      share={useShareMenuVersion(of)}
      isOpen={asking === "share"}
      onClose={onClose}
    />
  );
}

/** What the page's buttons open over it, one at a time; a course is added from beside the others. */
function MenuSheets({ wedding, menu, version, asking, onClose, onChoose }: OpenProps) {
  const projectId = wedding.id;
  const draft = draftOf(menu);
  const of = { projectId, menuId: menu.id, versionId: version?.id ?? "" };
  return (
    <>
      <MenuSheet {...{ wedding, menu, onClose }} isOpen={asking === "edit"} />
      <LineSheet
        {...{ projectId, menu, onClose }}
        version={asking === "line" ? (draft ?? null) : null}
        isOpen={asking === "start" || asking === "line"}
        onStarted={onChoose}
      />
      {draft ? <ShareSheet {...{ wedding, menu, draft, asking, onClose }} /> : null}
      <VersionMoveSheet
        {...{ version, onClose }}
        record={menu}
        noun={MENU_NOUN}
        move={isVersionMove(asking) ? asking : null}
        writes={useMenuMoves(of)}
        home={weddingMenusHref(projectId)}
      />
    </>
  );
}

interface PartsProps extends OpenProps {
  readonly rights: MenuRights;
  readonly onAsk: (asking: MenuAsking) => void;
}

/** What stands in the way of a menu, over it: put away, on hold, or for a function that is off. */
function MenuNotes({ wedding, menu, rights }: Pick<PartsProps, "wedding" | "menu" | "rights">) {
  const { name, isOff } = menu.function;
  return (
    <>
      {menu.status === "closed" ? (
        <PutAwayNote projectId={wedding.id} menu={menu} canBringBack={rights.canBringBack} />
      ) : null}
      {wedding.status === "on_hold" && rights.canTakeBack ? (
        <Callout kind="info" title="The wedding is on hold">
          Nothing goes to the family, and they answer nothing, until it goes on.
        </Callout>
      ) : null}
      {isOff && menu.status !== "closed" ? (
        <Callout kind="warning" title={`${name} no longer goes ahead`} testID="menu-function-off">
          This menu can’t go to the family. Choose another function for it, or put it away.
        </Callout>
      ) : null}
    </>
  );
}

/** The version's words and its courses: beside each other at a desk, the words first on a phone. */
function VersionParts(props: PartsProps) {
  const { wedding, menu, version, rights, asking, onAsk, onChoose, onClose } = props;
  const isWide = useLayoutAt("lg");
  const compared = version ? comparedVersion(menu.versions, version) : null;
  const words = (
    <MenuWords
      {...{ menu, version, compared, rights, onAsk, onChoose }}
      className={isWide && version ? "w-96 shrink-0" : undefined}
    />
  );
  if (!version || !compared) return words;
  const of = { projectId: wedding.id, menuId: menu.id, versionId: version.id };
  return (
    <View className={cn("gap-4.5", isWide && "flex-row-reverse items-start")}>
      {words}
      <Stack gap={4.5} className={isWide ? "min-w-0 flex-1" : undefined}>
        <MenuCourses
          key={version.id}
          {...{ of, version, compared }}
          canEdit={rights.canEdit && version.status === "draft"}
          isAddingCourse={asking === "course"}
          onCloseCourse={onClose}
        />
      </Stack>
    </View>
  );
}

/**
 * One menu of a wedding (TW-35, D-379): the version it stands at until another is chosen, course by course, then what it
 * is and who comes to eat it.
 *
 *   <MenuPage wedding={wedding} menu={menu} />
 */
export function MenuPage({ wedding, menu }: MenuPageProps) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [asking, setAsking] = useState<MenuAsking | null>(null);
  const rights = useMenuPermissions(wedding).rightsOn(menu);
  const { versions, numbers } = menu;
  const projectId = wedding.id;
  const version = versions.find(({ id }) => id === chosenId) ?? currentVersionOf(versions);
  const open = { wedding, menu, version, asking };
  const close = (): void => setAsking(null);
  return (
    <Stack gap={4.5}>
      <MenuNotes {...{ wedding, menu, rights }} />
      <VersionParts
        {...{ ...open, rights }}
        onAsk={setAsking}
        onChoose={setChosenId}
        onClose={close}
      />
      <Columns ratios={[1, 1]} gap={4.5} align="start">
        <MenuFacts {...{ wedding, menu, rights }} onAsk={setAsking} />
        {numbers ? (
          <MenuNumbers
            {...{ projectId, menu, numbers }}
            courses={version?.courses ?? []}
            isOpen={wedding.status !== "closed"}
          />
        ) : null}
      </Columns>
      <MenuSheets {...open} onClose={close} onChoose={setChosenId} />
    </Stack>
  );
}
