import type { MenuDetail, MenuVersion } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import type { VersionMove } from "@/features/shown-versions/version-moves";
import { draftOf, needsAnother, nextVersionNumber } from "@/features/shown-versions/version.format";

import type { MenuRights } from "./use-menu-permissions";

/** What a button on a menu's page opens over it. */
export type MenuAsking = VersionMove | "edit" | "start" | "line" | "course" | "share";

export interface MenuButtonsProps {
  readonly menu: MenuDetail;
  readonly version: MenuVersion | null;
  readonly rights: MenuRights;
  readonly onAsk: (asking: MenuAsking) => void;
}

type DraftProps = MenuButtonsProps & { readonly version: MenuVersion };

/** What a draft still allows: its dishes first, and then the family. */
function DraftButtons({ version, rights, onAsk }: DraftProps) {
  const hasDishes = version.courses.length > 0;
  return (
    <>
      {rights.canShare && hasDishes ? (
        <Button icon="send" onPress={() => onAsk("share")} testID="menu-share">
          Share with the family
        </Button>
      ) : null}
      {rights.canEdit ? (
        <>
          <Button
            variant={hasDishes ? "secondary" : "primary"}
            icon="plus"
            onPress={() => onAsk("course")}
            testID="menu-add-course"
          >
            Add a course
          </Button>
          <Button variant="secondary" onPress={() => onAsk("line")} testID="menu-write-line">
            {version.summary ? "Change the line" : "Write a line about it"}
          </Button>
        </>
      ) : null}
      {rights.canDelete ? (
        <Button variant="ghost" onPress={() => onAsk("delete-version")} testID="menu-drop">
          Delete this version
        </Button>
      ) : null}
    </>
  );
}

/** Start the next version; not while one is in the making, which is looked at instead. */
function StartButton({ menu, version, rights, onAsk }: MenuButtonsProps) {
  if (!rights.canStart || draftOf(menu)) return null;
  return (
    <Button
      variant={needsAnother(version) ? "primary" : "secondary"}
      icon="plus"
      onPress={() => onAsk("start")}
      testID="menu-start"
    >
      {`Add version ${nextVersionNumber(menu)}`}
    </Button>
  );
}

/**
 * What comes next for the version that is looked at: write its courses, share it, take back what the family is deciding
 * on, or start another. The one gold button is the next step.
 *
 *   <MenuButtons {...{ menu, version, rights }} onAsk={setAsking} />
 */
export function MenuButtons(props: MenuButtonsProps) {
  const { version, rights, onAsk } = props;
  const isDraft = version?.status === "draft";
  return (
    <Row gap={2.5} wrap className="mt-auto pt-1">
      {version && isDraft ? <DraftButtons {...props} version={version} /> : null}
      {isDraft ? null : <StartButton {...props} />}
      {version?.status === "shared" && rights.canTakeBack ? (
        <Button variant="secondary" onPress={() => onAsk("take-back")} testID="menu-take-back">
          Take it back
        </Button>
      ) : null}
    </Row>
  );
}
