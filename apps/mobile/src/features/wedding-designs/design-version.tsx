import { useState } from "react";

import {
  awaitsAmpm,
  type DesignDetail,
  type DesignVersion,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { isVersionSeen } from "@ampm/policy";
import { Button, Section, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { DesignCover } from "@/features/designs/design-cover";
import { writtenBy } from "@/features/designs/design-talk.format";
import { useDesignTalk, type DesignTalk } from "@/features/designs/use-design-talk";
import { WriteCommentSheet } from "@/features/designs/write-comment-sheet";

import { BetweenUs } from "./between-us";
import { DesignFacts } from "./design-facts";
import { DesignPictures } from "./design-pictures";
import { FamilySaid } from "./family-said";
import { isTalkedAbout, nextStep, type DesignAsking } from "./next-step";
import { NextStepCard, type ToAnswer } from "./next-step-card";
import type { DesignRights } from "./use-design-permissions";
import { useDesignPictureWrites } from "./use-design-writes";
import { VersionChips } from "./version-chips";
import { VersionNote } from "./version-note";

export interface DesignVersionProps {
  readonly wedding: WeddingProjectStaffView;
  readonly design: DesignDetail;
  /** Null while nobody has started it. */
  readonly version: DesignVersion | null;
  readonly rights: DesignRights;
  readonly onChoose: (versionId: string) => void;
  readonly onAsk: (asking: DesignAsking) => void;
}

/** The photograph and the talk take the wider part (ADesignTeam). */
const RATIO = 1.7;

/** A design nobody has started: its name where its picture will be, and the way to begin. */
function NotStarted({ design, version, rights, onAsk }: DesignVersionProps) {
  const step = nextStep({ design, version, rights, isAsked: false });
  return (
    <PageColumns
      look="close"
      ratio={RATIO}
      main={
        <>
          <DesignCover
            design={design}
            url={null}
            className="h-56 w-full rounded-md md:h-72 lg:h-96"
          />
          {step ? null : <Text tone="muted">Nobody has started it yet.</Text>}
        </>
      }
      side={
        <>
          <DesignFacts {...{ design, rights, onAsk }} />
          {step ? (
            <NextStepCard {...{ step, design, version, onAsk }} toAnswer={undefined} />
          ) : null}
        </>
      }
      testID="design"
    />
  );
}

type StartedProps = DesignVersionProps & { readonly version: DesignVersion };

/** What it shows, which the family reads beside its pictures, with the way to write it while it is a draft. */
function WhatItShows({
  version,
  rights,
  onAsk,
}: Pick<StartedProps, "version" | "rights" | "onAsk">) {
  const { summary, status } = version;
  const isDraft = status === "draft";
  if (!summary && !isDraft) return null;
  return (
    <Section
      title="What it shows"
      trailing={
        isDraft && rights.canEdit ? (
          <Button variant="link" onPress={() => onAsk("words")} testID="design-write">
            {summary ? "Change the words" : "Write what it shows"}
          </Button>
        ) : undefined
      }
    >
      {summary ? (
        <Text testID="design-words-shown">{summary}</Text>
      ) : (
        <Text tone="muted">Nothing written beside it yet.</Text>
      )}
    </Section>
  );
}

/** The comments that wait for AMPM, the oldest first, and the way to answer that one. */
function waitingOf(
  { design, version, rights }: StartedProps,
  talk: DesignTalk,
): ToAnswer | undefined {
  const waiting = talk.threads.filter(awaitsAmpm);
  const [thread] = waiting;
  if (!thread || !rights.canTalk || !isTalkedAbout(design, version)) return undefined;
  const last = thread.replies.at(-1) ?? thread.comment;
  return {
    name: writtenBy(last),
    // More of them may be further on than what is read so far.
    count: Math.max(waiting.length, design.unansweredCount),
    onAnswer: () => talk.begin({ kind: "reply", thread }),
  };
}

/** What the family says of it, what AMPM wants, what comes next, and whether it can still change. */
function Beside(props: StartedProps & Shown) {
  const { design, version, rights, onAsk, talk, onShow } = props;
  const toAnswer = talk && waitingOf(props, talk);
  const step = nextStep({ design, version, rights, isAsked: toAnswer !== undefined });
  return (
    <>
      <FamilySaid {...{ design, version, talk, rights, onShow }} />
      <DesignFacts {...{ design, rights, onAsk }} />
      {step ? <NextStepCard {...{ step, design, version, toAnswer, onAsk }} /> : null}
      <VersionNote {...{ version, rights, onAsk }} />
    </>
  );
}

interface Shown {
  readonly talk: DesignTalk | undefined;
  readonly onShow: (pictureId: string) => void;
}

/** One version: made afresh for another, whose pictures and comments are its own. */
function Started(props: StartedProps) {
  const { wedding, design, version, rights, onChoose, onAsk } = props;
  const [shownId, show] = useState<string | null>(null);
  const picture = version.pictures.find(({ id }) => id === shownId) ?? version.pictures[0];
  const of = { projectId: wedding.id, designId: design.id, versionId: version.id };
  const writes = useDesignPictureWrites(of);
  const isRead = rights.canReadTalk && isVersionSeen(version);
  const read = useDesignTalk({ ...of, side: "staff" }, { enabled: isRead });
  const talk = isRead ? read : undefined;
  return (
    <>
      <PageColumns
        look="close"
        ratio={RATIO}
        main={
          <>
            <VersionChips {...{ design, version, onChoose }} />
            <DesignPictures {...{ design, version, rights, writes, talk, picture }} onShow={show} />
            <WhatItShows {...{ version, rights, onAsk }} />
            {rights.canReadNotes ? (
              <BetweenUs
                of={of}
                versionNumber={version.versionNumber}
                canWrite={rights.canWriteNotes}
              />
            ) : null}
          </>
        }
        side={<Beside {...props} talk={talk} onShow={show} />}
        testID="design"
      />
      {talk ? <WriteCommentSheet talk={talk} reader="ampm" /> : null}
    </>
  );
}

/**
 * The version of a design that is looked at (ADesignTeam): its pictures with what the family pinned on them, what it
 * shows and the team's own talk, and beside them what the family said, the brief and what comes next.
 *
 *   <DesignVersionParts {...{ wedding, design, version, rights }} onChoose={setChosen} onAsk={setAsking} />
 */
export function DesignVersionParts(props: DesignVersionProps) {
  const { version } = props;
  return version ? (
    <Started key={version.id} {...props} version={version} />
  ) : (
    <NotStarted {...props} />
  );
}
