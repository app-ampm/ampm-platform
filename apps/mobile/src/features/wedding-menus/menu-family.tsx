import type { MenuDetail, MenuVersion } from "@ampm/core";
import { Button, Text } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { Panel } from "@/components/panel";
import { fixedNote, nextVersionNumber } from "@/features/shown-versions/version.format";

import { startLabel, type MenuAsking, type MenuStep } from "./menu-step";
import { familyWords } from "./menus.format";
import type { MenuRights } from "./use-menu-permissions";

export interface MenuFamilyProps {
  readonly menu: MenuDetail;
  readonly version: MenuVersion;
  readonly rights: MenuRights;
  /** What waits for the reader, which turns the panel into the page's ivory card. */
  readonly step: MenuStep | null;
  readonly onAsk: (asking: MenuAsking) => void;
}

type PartProps = Omit<MenuFamilyProps, "step">;

const Comment = ({ version: { answer } }: Pick<MenuFamilyProps, "version">) =>
  answer?.comment ? <Text className="text-lg">{`“${answer.comment}”`}</Text> : null;

/** A draft with dishes on it goes to the family next; for a function that is off the page's warning comes first. */
function ShareCard({ menu, version, onAsk }: PartProps) {
  const { isOff } = menu.function;
  return (
    <Panel
      tone={isOff ? "night" : "ivory"}
      title={`Show them version ${version.versionNumber}`}
      testID="menu-next"
    >
      <Text className="pb-2 text-md">
        The family reads every dish and answers. Nothing on it can change after that.
      </Text>
      <Button
        variant={isOff ? "secondary" : "primary"}
        size="lg"
        fullWidth
        onPress={() => onAsk("share")}
        testID="menu-share"
      >
        Share with the family
      </Button>
    </Panel>
  );
}

const STARTS: Partial<Record<MenuVersion["status"], string>> = {
  revision_requested: "They asked for changes",
  rejected: "They said no",
};

/** They left it with AMPM to make another: what they said, and the way to begin it. */
function StartCard({ menu, version, onAsk }: PartProps) {
  const next = `version ${nextVersionNumber(menu)}`;
  return (
    <Panel tone="ivory" title={STARTS[version.status] ?? `It needs ${next}`} testID="menu-next">
      <Text className="text-md" testID="menu-standing">
        {familyWords(version, new Date())}
      </Text>
      <Comment version={version} />
      <Text className="pb-2 text-md">
        {`Write ${next} from what is on this one. The family sees it once you share it.`}
      </Text>
      <Button size="lg" fullWidth onPress={() => onAsk("start")} testID="menu-start">
        {startLabel(menu)}
      </Button>
    </Panel>
  );
}

/** What the family has: since when and until when, what they said, and the way to take it back. */
function WithFamily({ version, rights, onAsk }: PartProps) {
  const fixed = fixedNote(version);
  return (
    <Panel title="With the family" testID="menu-family">
      <Text className="text-md" testID="menu-standing">
        {familyWords(version, new Date())}
      </Text>
      <Comment version={version} />
      {fixed ? (
        <Text tone="muted" className="text-sm">
          {fixed}
        </Text>
      ) : null}
      {version.status === "shared" && rights.canTakeBack ? (
        <Button
          variant="secondary"
          size="lg"
          fullWidth
          onPress={() => onAsk("take-back")}
          testID="menu-take-back"
        >
          Take it back
        </Button>
      ) : null}
    </Panel>
  );
}

/** That only the team sees a draft, and the way to be rid of it. */
const DraftNote = ({ version, rights, onAsk }: PartProps) => (
  <NotePanel
    icon="lock"
    title={`Version ${version.versionNumber} is a draft`}
    text="Only the team sees it until you share it."
    testID="menu-draft-note"
  >
    {rights.canDelete ? (
      <Button variant="link" onPress={() => onAsk("delete-version")} testID="menu-drop">
        Delete this version
      </Button>
    ) : null}
  </NotePanel>
);

/**
 * Where the version that is looked at stands with the family (AMenuTeam's "With the family"): the page's ivory card
 * while it waits for AMPM, a quiet panel while it waits for them or is settled.
 *
 *   <MenuFamily {...{ menu, version, rights, step }} onAsk={setAsking} />
 */
export function MenuFamily({ step, ...props }: MenuFamilyProps) {
  if (step === "start") return <StartCard {...props} />;
  if (props.version.status !== "draft") return <WithFamily {...props} />;
  return (
    <>
      {step === "share" ? <ShareCard {...props} /> : null}
      <DraftNote {...props} />
    </>
  );
}
