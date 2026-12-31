import { useState } from "react";

import type { MenuDetail, MenuVersion, WeddingProjectStaffView } from "@ampm/core";
import { Button, EmptyState, Section, Text } from "@ampm/ui";

import { comparedVersion, type ComparedVersion } from "@/features/menus/compared-version";
import { dishCount, dishesWords } from "@/features/menus/menu-look";
import { ChoiceChips } from "@/features/shown-versions/choice-chips";

import { DraftSheets, MenuCourses, type DraftTarget } from "./menu-courses";
import { MenuDishes } from "./menu-dishes";
import type { MenuAsking } from "./menu-step";
import { changesLine } from "./menus.format";
import type { MenuRights } from "./use-menu-permissions";

export interface MenuVersionPartsProps {
  readonly wedding: WeddingProjectStaffView;
  readonly menu: MenuDetail;
  readonly version: MenuVersion;
  readonly rights: MenuRights;
  readonly onChoose: (versionId: string) => void;
  readonly onAsk: (asking: MenuAsking) => void;
}

/** A chip for each version, the newest first; the only one there is has nothing to choose. */
function VersionChips({
  menu: { versions },
  version,
  onChoose,
}: Pick<MenuVersionPartsProps, "menu" | "version" | "onChoose">) {
  if (versions.length === 1) return null;
  return (
    <ChoiceChips
      label="Versions"
      options={versions.map(({ id, versionNumber }) => ({
        value: id,
        label: `Version ${versionNumber}`,
      }))}
      value={version.id}
      onChange={onChoose}
      isLine
      testID="versions"
    />
  );
}

/** Nothing on it yet: the first course is the next thing, for whoever writes menus. */
const NoDishes = ({ onBegin }: { readonly onBegin: (() => void) | undefined }) => (
  <EmptyState
    icon="utensils"
    title="No dishes yet"
    description={
      onBegin
        ? "Add a course with its dishes, one on each line. You can paste what the hotel sent."
        : "They show here once somebody writes them."
    }
    action={onBegin ? { label: "Add a course", variant: "primary", onPress: onBegin } : undefined}
    testID="menu-no-courses"
  />
);

/** How much is on it, what it changes about the one before, and how a draft's dish is changed. */
function sizeLine(version: MenuVersion, compared: ComparedVersion, isEditable: boolean): string {
  const words = [
    `${dishesWords(dishCount(version.courses))}.`,
    changesLine(compared),
    isEditable ? "Press one to change it." : null,
  ];
  return words.filter(Boolean).join(" ");
}

/**
 * The version of a menu that is looked at (AMenuTeam): what is written about it, its dishes in a table, and under them
 * its courses while it is a draft its reader may change.
 *
 *   <MenuVersionParts {...{ wedding, menu, version, rights }} onChoose={setChosen} onAsk={setAsking} />
 */
export function MenuVersionParts(props: MenuVersionPartsProps) {
  const { wedding, menu, version, rights, onChoose, onAsk } = props;
  const [target, setTarget] = useState<DraftTarget | null>(null);
  const { courses, summary, versionNumber } = version;
  const canEdit = rights.canEdit && version.status === "draft";
  const compared = comparedVersion(menu.versions, version);
  const of = { projectId: wedding.id, menuId: menu.id, versionId: version.id };
  const writeLine = (
    <Button variant="link" onPress={() => onAsk("line")} testID="menu-write-line">
      {summary ? "Change the line" : "Write a line about it"}
    </Button>
  );
  return (
    <>
      <Section title={`Version ${versionNumber}`} trailing={canEdit ? writeLine : undefined}>
        <VersionChips {...{ menu, version, onChoose }} />
        {summary ? <Text testID="menu-summary-shown">{summary}</Text> : null}
        {courses.length > 0 ? (
          <>
            <MenuDishes
              compared={compared}
              onDish={canEdit ? (at) => setTarget({ kind: "dish", at }) : undefined}
            />
            <Text tone="muted" className="text-sm" testID="menu-size">
              {sizeLine(version, compared, canEdit)}
            </Text>
          </>
        ) : (
          <NoDishes onBegin={canEdit ? () => setTarget({ kind: "begin" }) : undefined} />
        )}
      </Section>
      {canEdit && courses.length > 0 ? <MenuCourses courses={courses} onOpen={setTarget} /> : null}
      {canEdit ? (
        <DraftSheets {...{ of, version, target }} onClose={() => setTarget(null)} />
      ) : null}
    </>
  );
}
