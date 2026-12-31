import { formatNearDay, type ClientMenuDetail, type ClientMenuVersion } from "@ampm/core";
import { Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { NotePanel } from "@/components/note-panel";
import { Panel } from "@/components/panel";
import type { ComparedVersion } from "@/features/menus/compared-version";
import { dishCount, dishesWords, styleName } from "@/features/menus/menu-look";
import { AskedPanel } from "@/features/shown-versions/asked-panel";
import { SaidPanel } from "@/features/shown-versions/said-panel";
import { SettledCard } from "@/features/shown-versions/settled-card";
import { given, isNewest } from "@/features/shown-versions/shown-version.format";
import { useAsked } from "@/features/shown-versions/use-asked";

import { comingWords, fromWords, menuChanges, nutsLine } from "./family-menus.format";
import { MenuAnswers } from "./menu-answers";

export interface MenuSideProps {
  readonly projectId: string;
  readonly menu: ClientMenuDetail;
  /** The one on the page: the newest they were shown, or one before it. */
  readonly version: ClientMenuVersion;
  /** Its dishes beside those of the version they were shown before it. */
  readonly compared: ComparedVersion;
  /** The buttons stand along a phone's foot. */
  readonly isAskedAtFoot: boolean;
}

/** The answer asked of them, or what they said once they have. */
function MenuStanding({ projectId, menu, version, isAskedAtFoot }: MenuSideProps) {
  const asked = useAsked(projectId, menu, version);
  const isNow = isNewest(menu, version);
  if (isNow && menu.standing === "approved")
    return <SettledCard approval={menu.approval} version={version} />;
  if (!isNow || menu.standing !== "waiting") return <SaidPanel version={version} />;
  if (!asked) return null;
  return (
    <AskedPanel
      title="Your answer"
      asked={asked}
      about={`${fromWords(version)}.`}
      answers={(look) => <MenuAnswers version={version} approval={asked.approval} {...look} />}
      isAskedAtFoot={isAskedAtFoot}
      testID="menu"
    />
  );
}

/** Dish by dish, what is not as it was in the version before; nothing for the first. */
function Changes({ compared }: Pick<MenuSideProps, "compared">) {
  if (compared.since === null) return null;
  const changes = menuChanges(compared);
  return (
    <Panel title={`Changed since version ${compared.since}`} testID="menu-changes-made">
      {changes.length > 0 ? (
        <FactRows items={changes} />
      ) : (
        <Text className="text-md">Nothing: every dish is as it was.</Text>
      )}
    </Panel>
  );
}

/** How it is served, how much is on it and for how many. */
function GoodToKnow({ menu, version }: Pick<MenuSideProps, "menu" | "version">) {
  const coming = comingWords(menu.coming);
  const { by, at } = version.shared;
  return (
    <Panel title="Good to know" testID="menu-side">
      <FactRows
        items={[
          { key: "style", label: "Served", value: styleName(menu.serviceStyle) },
          { key: "dishes", label: "On it", value: dishesWords(dishCount(version.courses)) },
          ...(coming ? [{ key: "coming", label: "For", value: coming }] : []),
          {
            key: "from",
            label: "From",
            value: `${given(by.name)}, ${formatNearDay(at, new Date())}`,
          },
        ]}
      />
    </Panel>
  );
}

/**
 * Beside a menu (AMenu), or under it on a phone: their answer to it, what changed since the version before, how it is
 * served, and which dishes have nuts.
 *
 *   <MenuSide {...{ projectId, menu, version, compared }} isAskedAtFoot={false} />
 */
export function MenuSide(props: MenuSideProps) {
  const nuts = nutsLine(props.compared);
  return (
    <>
      <MenuStanding {...props} />
      <Changes compared={props.compared} />
      <GoodToKnow menu={props.menu} version={props.version} />
      {nuts ? (
        <NotePanel icon="alert-circle" title="Has nuts" text={nuts} testID="menu-nuts" />
      ) : null}
    </>
  );
}
