import { hasSampleWedding, useMe } from "@ampm/api-client";
import type { ClientDesignDetail, ClientDesignVersion } from "@ampm/core";
import { Callout, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { useReaderId } from "@/features/approvals/use-reader-id";
import { DesignThreads } from "@/features/designs/design-threads";
import type { DesignTalk } from "@/features/designs/use-design-talk";
import { WriteAboutAll } from "@/features/designs/write-about-all";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { useWindowClass } from "@/navigation/use-window-class";

import { DesignAnswers } from "./design-answers";
import { EARLIER, fromLine, standingChip, versionLine } from "./family-designs.format";
import { SettledCard } from "./settled-card";

export interface DesignWordsProps {
  readonly projectId: string;
  readonly design: ClientDesignDetail;
  readonly version: ClientDesignVersion;
  readonly talk: DesignTalk;
  readonly onShow: (pictureId: string) => void;
}

/** The version a design stands at for them: the newest they were shown. */
export const isNewest = (
  { versions }: Pick<ClientDesignDetail, "versions">,
  { id }: Pick<ClientDesignVersion, "id">,
): boolean => versions[0]?.id === id;

/** What it is called, where it stands, who sent it and what it is for. */
export function DesignTitle({ design, version }: Pick<DesignWordsProps, "design" | "version">) {
  const placed = { standing: design.standing, version, answerBy: design.approval?.answerBy };
  const chip = isNewest(design, version) ? standingChip(placed, new Date()) : EARLIER;
  return (
    <Stack gap={2.5}>
      <Row gap={3} align="start" justify="between" wrap>
        <Text variant="title" accessibilityRole="header" className="min-w-36 flex-1">
          {design.title}
        </Text>
        <StatusChip {...chip} testID="design-standing" />
      </Row>
      <Text tone="muted">{fromLine(design, version)}</Text>
      {version.summary ? <Text>{version.summary}</Text> : null}
    </Stack>
  );
}

/** What the family said of it, in the words of whoever answered; nothing while they have not. */
function TheirAnswer({ version }: Pick<DesignWordsProps, "version">) {
  const line = versionLine(version, useReaderId(), new Date());
  if (!version.answer) return null;
  const { comment } = version.answer;
  return (
    <Text tone="muted" testID="design-answer">
      {comment ? `${line}: “${comment}”` : `${line}.`}
    </Text>
  );
}

/** What is said about the version, and the field for more while it is open. */
function Talk({ design, version, talk, onShow }: DesignWordsProps) {
  const { isWide } = useWindowClass();
  const press = isWide ? "Click" : "Tap";
  const { canComment } = version;
  const isEarlier = !isNewest(design, version);
  // Once it is settled they still can, but nothing asks them to.
  const isAsked = canComment && design.standing !== "approved";
  return (
    <Stack gap={4}>
      {isAsked ? (
        <Text testID="design-how-to-pin">{`${press} the picture to put a comment on a place in it.`}</Text>
      ) : null}
      <DesignThreads talk={talk} reader="client" canWrite={canComment} onShow={onShow} />
      {canComment ? (
        <WriteAboutAll talk={talk} versionId={version.id} placeholder="Write about all of it" />
      ) : null}
      {isEarlier && talk.threads.length > 0 ? (
        <Text tone="muted">
          This was an earlier version, so its comments are only here to read.
        </Text>
      ) : null}
    </Stack>
  );
}

/** The answer that is asked of them, which goes when they have given it; on the sample wedding of a demo, what would stand here. */
function Answer({ projectId, design, version }: DesignWordsProps) {
  const isSample = hasSampleWedding(useMe().data);
  const stop = useWeddingStops()(projectId);
  const { approval, standing } = design;
  if (!isNewest(design, version) || standing !== "waiting") return null;
  if (isSample)
    return (
      <Callout kind="info" title="On your own wedding you answer here" testID="design-sample">
        You say yes, ask for changes or say no, and press the picture to say what you mean.
      </Callout>
    );
  if (stop || !approval) return null;
  return <DesignAnswers version={version} approval={approval} />;
}

/**
 * Beside a design's picture, or under it on a phone: what it is, what was said about it and the family's answer
 * (App-Approve, Portal-Approve).
 *
 *   <DesignWords {...{ projectId, design, version, talk }} onShow={showPicture} />
 */
export function DesignWords(props: DesignWordsProps) {
  const { design, version } = props;
  const isSettled = design.standing === "approved" && isNewest(design, version);
  return (
    <Stack gap={4.5} testID="design-words">
      <DesignTitle design={design} version={version} />
      {isSettled ? (
        <SettledCard design={design} version={version} />
      ) : (
        <TheirAnswer version={version} />
      )}
      <Talk {...props} />
      <Answer {...props} />
    </Stack>
  );
}
