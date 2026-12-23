import { useState } from "react";

import { PROPOSAL_COMMENT_MAX, type DesignCommentInput } from "@ampm/core";
import { ConfirmSheet, Input } from "@ampm/ui";

import type { ThreadSide } from "@/features/consultancy/proposal.format";
import { useKeptText } from "@/lib/kept-state";

import { writtenBy } from "./design-talk.format";
import type { DesignTalk, WritingAbout } from "./use-design-talk";

export interface WriteCommentSheetProps {
  readonly talk: DesignTalk;
  readonly reader: ThreadSide;
}

interface SheetWords {
  readonly title: string;
  readonly description: string;
  readonly label: string;
}

/** What the sheet asks: a word about a place, or an answer to somebody. */
function wordsFor(about: WritingAbout, reader: ThreadSide): SheetWords {
  if (about.kind === "place")
    return {
      title: "What about this place?",
      description:
        reader === "client"
          ? "We’ll see it on the picture, just where you pressed."
          : "The family sees it on the picture, just where you pressed.",
      label: "Your comment",
    };
  const { comment } = about.thread;
  const who = writtenBy(comment);
  return { title: `Answer ${who}`, description: `“${comment.body}”`, label: "Your answer" };
}

const toSend = (about: WritingAbout, body: string): DesignCommentInput =>
  about.kind === "place" ? { body, pin: about.pin } : { body, replyTo: about.thread.comment.id };

const keyOf = (about: WritingAbout): string =>
  about.kind === "place" ? `place-${about.pin.pictureId}` : `reply-${about.thread.comment.id}`;

function WriteSheet({ talk, reader, about }: WriteCommentSheetProps & { about: WritingAbout }) {
  const [text, setText] = useKeptText(`design-comment-${keyOf(about)}`);
  const [isMissing, setMissing] = useState(false);
  const { title, description, label } = wordsFor(about, reader);
  const send = (): void => {
    const body = text.trim();
    if (body === "") return setMissing(true);
    talk.send(toSend(about, body), () => {
      setText("");
      talk.stop();
    });
  };
  const write = (next: string): void => {
    setText(next);
    setMissing(false);
  };
  return (
    <ConfirmSheet
      open={talk.isWriting}
      onClose={talk.stop}
      title={title}
      description={description}
      confirmLabel="Send"
      loading={talk.isSending}
      onConfirm={send}
      testID="design-comment-sheet"
    >
      <Input
        label={label}
        value={text}
        onChangeText={write}
        errorText={isMissing ? "Write a few words first." : undefined}
        multiline
        required
        maxLength={PROPOSAL_COMMENT_MAX}
        testID="design-comment-text"
      />
    </ConfirmSheet>
  );
}

/**
 * Where a comment on a place in the picture is written, or an answer to one: over the page, so that a phone needn't
 * scroll between the picture and the field. What was typed stays when it doesn't arrive.
 *
 *   <WriteCommentSheet talk={talk} reader="client" />
 */
export function WriteCommentSheet({ talk, reader }: WriteCommentSheetProps) {
  const { about } = talk;
  return about ? <WriteSheet key={keyOf(about)} {...{ talk, reader, about }} /> : null;
}
