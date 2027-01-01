import type { ClientInvitationDetail, ClientInvitationVersion } from "@ampm/core";
import { Card, Section, Stack, Text } from "@ampm/ui";

import { DesignStage } from "@/features/designs/design-stage";
import { PictureStrip } from "@/features/designs/picture-strip";
import { lookOf, sideName } from "@/features/invitations/invitation-look";
import type { SideChoice } from "@/features/invitations/use-side";
import { ChoiceChips } from "@/features/shown-versions/choice-chips";
import { VersionBar } from "@/features/shown-versions/version-bar";

import { useShownInvitation } from "./use-shown-invitation";

export interface InvitationShownProps {
  readonly invitation: ClientInvitationDetail;
  /** The one on the page: the newest they were shown, or one before it. */
  readonly version: ClientInvitationVersion;
  readonly onChoose: (versionId: string) => void;
}

/** The words the guests will read, line by line; the bride's side's or the groom's, where each has its own. */
function Message({ words }: { readonly words: SideChoice }) {
  const { sides, side, choose, text } = words;
  if (!text) return null;
  return (
    <Section
      title="The message with it"
      trailing={
        sides.length > 1 ? (
          <ChoiceChips
            label="Whose words"
            options={sides.map((each) => ({ value: each, label: sideName(each) }))}
            value={side}
            onChange={choose}
            testID="invitation-side"
          />
        ) : undefined
      }
    >
      <Card padding="none" className="rounded-md p-5 md:px-8 md:py-7" testID="invitation-words">
        <Text tone="primary" className="text-lg" selectable>
          {text}
        </Text>
      </Card>
    </Section>
  );
}

/**
 * An invitation as the guests will have it (AInvites): its pictures on the page's one ivory card, the versions under it,
 * and the words that go with it. Key it by the version: another has pictures and words of its own.
 *
 *   <InvitationShown key={version.id} invitation={invitation} version={version} onChoose={choose} />
 */
export function InvitationShown({ invitation, version, onChoose }: InvitationShownProps) {
  const { picture, showPicture, words } = useShownInvitation(version);
  return (
    <>
      <Stack gap={5}>
        <Card
          tone="ivory"
          padding="none"
          className="rounded-md p-5 md:p-9"
          testID="invitation-paper"
        >
          <DesignStage
            design={lookOf(invitation)}
            picture={picture}
            reader="client"
            // On the card's own ivory: a picture of any shape stands whole on it.
            className="h-80 w-full rounded bg-surface md:h-96 lg:h-112"
          />
        </Card>
        <VersionBar record={invitation} version={version} onChoose={onChoose} testID="invitation" />
        <PictureStrip pictures={version.pictures} shownId={picture?.id} onShow={showPicture} />
      </Stack>
      <Message words={words} />
    </>
  );
}
