import type { InvitationDetail, InvitationVersion } from "@ampm/core";
import { Button, Section, Text } from "@ampm/ui";

import { SideSwitch } from "@/features/invitations/side-switch";
import { useSide } from "@/features/invitations/use-side";
import { WordsCard } from "@/features/invitations/words-card";
import { ChoiceChips } from "@/features/shown-versions/choice-chips";
import { versionWithState } from "@/features/wedding-designs/designs.format";

export interface VersionChipsProps {
  readonly invitation: Pick<InvitationDetail, "versions">;
  /** The one that is looked at. */
  readonly version: InvitationVersion;
  readonly onChoose: (versionId: string) => void;
}

/**
 * A chip for each version of an invitation, the newest first and with where it stands (ADesignTeam); the only one there
 * is has nothing to choose, and is said in words.
 *
 *   <VersionChips invitation={invitation} version={version} onChoose={setChosen} />
 */
export function VersionChips({ invitation, version, onChoose }: VersionChipsProps) {
  const { versions } = invitation;
  if (versions.length === 1) {
    return (
      <Text weight="semibold" tone="primary" testID="versions">
        {versionWithState(version)}
      </Text>
    );
  }
  return (
    <ChoiceChips
      label="Versions"
      options={versions.map((each, index) => ({
        value: each.id,
        label: index === 0 ? versionWithState(each) : `Version ${each.versionNumber}`,
        spoken: versionWithState(each),
      }))}
      value={version.id}
      onChange={onChoose}
      isLine
      testID="versions"
    />
  );
}

export interface GuestWordsProps {
  readonly version: InvitationVersion;
  /** Opens the words of a draft; left out where the page's card does, or nobody may. */
  readonly onWrite: (() => void) | undefined;
}

/** What the guests of each side would read, and beside it for the family what this version is. */
export function GuestWords({ version, onWrite }: GuestWordsProps) {
  const { words, summary, versionNumber } = version;
  const sides = useSide(words);
  return (
    <>
      <Section title="What the guests read" trailing={<SideSwitch words={sides} />}>
        {sides.text ? (
          <WordsCard text={sides.text} />
        ) : (
          <Text tone="muted">Nothing written yet.</Text>
        )}
        {onWrite ? (
          <Button variant="link" onPress={onWrite} className="self-start" testID="invitation-write">
            Change the words
          </Button>
        ) : null}
      </Section>
      {summary ? (
        <Section title={versionNumber === 1 ? "About it" : "What changed"}>
          <Text testID="invitation-summary-shown">{summary}</Text>
        </Section>
      ) : null}
    </>
  );
}
