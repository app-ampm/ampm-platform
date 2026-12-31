import { useState } from "react";

import { useShareMenuVersion } from "@ampm/api-client";
import type { MenuDetail, MenuVersion, WeddingProjectStaffView } from "@ampm/core";
import { currentVersionOf } from "@ampm/policy";
import { Button, Callout, EmptyState } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { PageColumns } from "@/components/page-columns";
import { ShareVersionSheet } from "@/features/shown-versions/share-version-sheet";
import { VersionMoveSheet } from "@/features/shown-versions/version-move-sheet";
import { isVersionMove } from "@/features/shown-versions/version-moves";
import { draftOf } from "@/features/shown-versions/version.format";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { weddingMenusHref } from "@/features/weddings/weddings.format";

import { LineSheet } from "./line-sheet";
import { MenuFacts, MenuPrice } from "./menu-facts";
import { MenuFamily } from "./menu-family";
import { MenuNumbers } from "./menu-numbers";
import { MenuSheet } from "./menu-sheet";
import { canStartAnother, menuStep, startLabel, type MenuAsking } from "./menu-step";
import { MenuVersionParts } from "./menu-version";
import { asksFor, MENU_NOUN, servedWords, shareBlocker } from "./menus.format";
import { PutAwayNote } from "./put-away-note";
import { useMenuPermissions, type MenuRights } from "./use-menu-permissions";
import { useMenuMoves } from "./use-menu-writes";

export interface MenuPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly menu: MenuDetail;
}

interface PartsProps extends MenuPageProps {
  /** The version that is looked at; null while nobody has written one. */
  readonly version: MenuVersion | null;
  readonly rights: MenuRights;
  readonly onChoose: (versionId: string) => void;
  readonly onAsk: (asking: MenuAsking) => void;
}

/** The dishes take the wider part (AMenuTeam). */
const RATIO = 1.7;

/** Its name and what it is for, and the way to the next version where nothing else on the page asks for it. */
function MenuHead({ wedding, menu, version, rights, onAsk }: PartsProps) {
  const isAsked = version === null || menuStep({ menu, version, rights }) === "start";
  const canStart = canStartAnother({ menu, rights }) && !isAsked;
  return (
    <WeddingHead
      wedding={wedding}
      section="menus"
      record={menu.title}
      line={servedWords(menu.function)}
      actions={
        canStart ? (
          <Button variant="secondary" onPress={() => onAsk("start")} testID="menu-start">
            {startLabel(menu)}
          </Button>
        ) : undefined
      }
    />
  );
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

/** A menu nobody has written: the first version is the one thing to do. */
function NotWritten({ menu, rights, onAsk }: Pick<PartsProps, "menu" | "rights" | "onAsk">) {
  const start = {
    label: startLabel(menu),
    variant: "primary",
    onPress: () => onAsk("start"),
  } as const;
  return (
    <EmptyState
      icon="utensils"
      title="Nobody has written it yet"
      description={
        rights.canStart
          ? "Start the first version, then add its courses."
          : "Its dishes show here once somebody does."
      }
      action={rights.canStart ? start : undefined}
      testID="menu-not-written"
    />
  );
}

/** Where it stands with the family, who eats, and that nobody's allergy is read here. */
function Beside({ wedding, menu, version, rights, onAsk }: PartsProps) {
  const { numbers } = menu;
  const step = menuStep({ menu, version, rights });
  return (
    <>
      {version ? <MenuFamily {...{ menu, version, rights, step, onAsk }} /> : null}
      {numbers ? (
        <>
          <MenuNumbers
            {...{ menu, numbers }}
            projectId={wedding.id}
            courses={version?.courses ?? []}
            isOpen={wedding.status !== "closed"}
          />
          <NotePanel
            icon="lock"
            title="Allergies aren’t here"
            text="They stand on each household’s page, for the people who need them."
            testID="menu-allergies-note"
          />
        </>
      ) : null}
    </>
  );
}

function MenuParts(props: PartsProps) {
  const { wedding, menu, version, rights, onAsk } = props;
  return (
    <>
      <MenuHead {...props} />
      <MenuNotes {...{ wedding, menu, rights }} />
      <PageColumns
        look="close"
        ratio={RATIO}
        main={
          version ? (
            // Made afresh for another version, whose dishes are its own.
            <MenuVersionParts key={version.id} {...props} version={version} />
          ) : (
            <NotWritten {...{ menu, rights, onAsk }} />
          )
        }
        side={<Beside {...props} />}
        foot={
          <>
            <MenuFacts {...{ wedding, menu, rights, onAsk }} />
            <MenuPrice {...{ wedding, menu }} />
          </>
        }
        testID="menu"
      />
    </>
  );
}

interface SheetsProps extends MenuPageProps {
  readonly version: MenuVersion | null;
  readonly asking: MenuAsking | null;
  readonly onClose: () => void;
  readonly onStarted: (versionId: string) => void;
}

/** Shows the draft to the family: made only while there is one. */
function ShareSheet({
  wedding,
  menu,
  draft,
  asking,
  onClose,
}: Pick<SheetsProps, "wedding" | "menu" | "asking" | "onClose"> & { readonly draft: MenuVersion }) {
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

/** What the page's buttons open over it, one at a time; a draft's dishes open their own. */
function MenuSheets({ wedding, menu, version, asking, onClose, onStarted }: SheetsProps) {
  const projectId = wedding.id;
  const draft = draftOf(menu);
  const of = { projectId, menuId: menu.id, versionId: version?.id ?? "" };
  return (
    <>
      <MenuSheet {...{ wedding, menu, onClose }} isOpen={asking === "edit"} />
      <LineSheet
        {...{ projectId, menu, onClose, onStarted }}
        version={asking === "line" ? (draft ?? null) : null}
        isOpen={asking === "start" || asking === "line"}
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

/**
 * One menu of a wedding (TW-35, D-379, AMenuTeam): the dishes of the version it stands at until another is chosen, and
 * beside them where that is with the family, who comes to eat it, and what the menu is.
 *
 *   <MenuPage wedding={wedding} menu={menu} />
 */
export function MenuPage({ wedding, menu }: MenuPageProps) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [asking, setAsking] = useState<MenuAsking | null>(null);
  const rights = useMenuPermissions(wedding).rightsOn(menu);
  const version =
    menu.versions.find(({ id }) => id === chosenId) ?? currentVersionOf(menu.versions);
  return (
    <>
      <MenuParts {...{ wedding, menu, version, rights }} onChoose={setChosenId} onAsk={setAsking} />
      <MenuSheets
        {...{ wedding, menu, version, asking }}
        onClose={() => setAsking(null)}
        onStarted={setChosenId}
      />
    </>
  );
}
