import { useState } from "react";
import { View } from "react-native";

import {
  awaitsAmpm,
  type DesignDetail,
  type DesignVersion,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { isVersionSeen } from "@ampm/policy";
import { Card, cn, Text, useLayoutAt } from "@ampm/ui";

import { DesignCover } from "@/features/designs/design-cover";
import { writtenBy } from "@/features/designs/design-talk.format";
import { useDesignTalk, type DesignTalk } from "@/features/designs/use-design-talk";
import { WriteCommentSheet } from "@/features/designs/write-comment-sheet";
import { VersionPictures } from "@/features/shown-versions/version-pictures";

import { DesignButtons, type DesignAsking, type DesignButtonsProps } from "./design-buttons";
import { FamilyTalk, isTalkedAbout } from "./family-talk";
import type { DesignRights } from "./use-design-permissions";
import { useDesignPictureWrites } from "./use-design-writes";
import { DesignTitle, VersionWords } from "./version-words";

export interface VersionPanelProps {
  readonly wedding: WeddingProjectStaffView;
  readonly design: DesignDetail;
  /** Null while nobody has started it. */
  readonly version: DesignVersion | null;
  readonly rights: DesignRights;
  readonly onChoose: (versionId: string) => void;
  readonly onAsk: (asking: DesignAsking) => void;
}

const WORDS = "gap-3.5 p-4.5 md:p-7";
const WORDS_BESIDE = "w-96 shrink-0";

/** A design nobody has started: a drawing of what it is for, and the way to begin. */
function NotStarted({ design, version, rights, onAsk }: VersionPanelProps) {
  const isWide = useLayoutAt("lg");
  return (
    <Card padding="none" className={cn("md:rounded-3xl", isWide && "flex-row")} testID="design">
      <DesignCover
        design={design}
        url={null}
        className={isWide ? "min-h-96 flex-1" : "h-56 w-full"}
      />
      <View className={cn(WORDS, isWide && WORDS_BESIDE)}>
        <DesignTitle design={design} version={version} />
        <Text tone="muted">
          {rights.canStart
            ? "Nobody has started it yet. Add the first version, then its pictures."
            : "Nobody has started it yet."}
        </Text>
        <DesignButtons {...{ design, version, rights, onAsk }} />
      </View>
    </Card>
  );
}

type StartedProps = VersionPanelProps & { readonly version: DesignVersion };

/** The oldest comment that waits for AMPM, and the way to answer it. */
function toAnswer(
  { design, version, rights }: StartedProps,
  talk: DesignTalk,
): DesignButtonsProps["answer"] {
  const thread = talk.threads.find(awaitsAmpm);
  if (!thread || !rights.canTalk || !isTalkedAbout(design, version)) return undefined;
  const last = thread.replies.at(-1) ?? thread.comment;
  return { name: writtenBy(last), onPress: () => talk.begin({ kind: "reply", thread }) };
}

/** One version: made afresh for another, whose pictures and comments are its own. */
function Started(props: StartedProps) {
  const { wedding, design, version, rights, onChoose, onAsk } = props;
  const isWide = useLayoutAt("lg");
  const [shownId, show] = useState<string | null>(null);
  const picture = version.pictures.find(({ id }) => id === shownId) ?? version.pictures[0];
  const of = { projectId: wedding.id, designId: design.id, versionId: version.id };
  const writes = useDesignPictureWrites(of);
  const isRead = rights.canReadTalk && isVersionSeen(version);
  const read = useDesignTalk({ ...of, side: "staff" }, { enabled: isRead });
  const talk = isRead ? read : undefined;
  return (
    <Card padding="none" className={cn("md:rounded-3xl", isWide && "flex-row")} testID="design">
      <VersionPictures
        {...{ look: design, version, rights, writes, talk, picture }}
        needsOne
        example="e.g. The stage from the lawn"
        onShow={show}
        className={isWide ? "min-w-0 flex-1" : undefined}
      />
      <View className={cn(WORDS, isWide && WORDS_BESIDE)}>
        <DesignTitle design={design} version={version} />
        <VersionWords design={design} version={version} onChoose={onChoose} />
        {talk ? <FamilyTalk {...{ design, version, talk, rights }} onShow={show} /> : null}
        <DesignButtons
          {...{ design, version, rights, onAsk }}
          answer={talk && toAnswer(props, talk)}
        />
      </View>
      {talk ? <WriteCommentSheet talk={talk} reader="ampm" /> : null}
    </Card>
  );
}

/**
 * The version that is looked at: its pictures with what the family pinned on them, and beside them what it is, what
 * they say, and what comes next (Admin-Designs).
 *
 *   <VersionPanel {...{ wedding, design, version, rights }} onChoose={setChosen} onAsk={setAsking} />
 */
export function VersionPanel(props: VersionPanelProps) {
  const { version } = props;
  return version ? (
    <Started key={version.id} {...props} version={version} />
  ) : (
    <NotStarted {...props} />
  );
}
