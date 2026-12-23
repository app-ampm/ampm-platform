import { useState } from "react";

import {
  useDesignConversation,
  useWriteAboutDesign,
  type CursorListResult,
  type DesignConversationAt,
} from "@ampm/api-client";
import {
  designThreads,
  isAppError,
  type DesignComment,
  type DesignCommentInput,
  type DesignPin,
  type DesignThread,
} from "@ampm/core";
import { useToast } from "@ampm/ui";

/** What a comment being written is about: a place in a picture, or somebody's comment. */
export type WritingAbout =
  | { readonly kind: "place"; readonly pin: DesignPin }
  | { readonly kind: "reply"; readonly thread: DesignThread };

export interface DesignTalk {
  readonly said: CursorListResult<DesignComment>;
  readonly threads: readonly DesignThread[];
  /** The comment that is looked at, on the picture and beside it. */
  readonly selectedId: string | null;
  readonly select: (commentId: string) => void;
  /** What the sheet is about; it keeps its words while it closes. */
  readonly about: WritingAbout | null;
  readonly isWriting: boolean;
  readonly begin: (about: WritingAbout) => void;
  readonly stop: () => void;
  readonly isSending: boolean;
  /** Sends a comment, a refused one saying why; `onDone` once it is there. */
  readonly send: (comment: DesignCommentInput, onDone: () => void) => void;
}

/**
 * What is said about one version of a design, which comment is looked at, and what is being written (CP-29, AC-09.5).
 * One for the picture and the words beside it, so that they are on the same comment.
 *
 *   const talk = useDesignTalk({ projectId, designId, versionId, side: "client" });
 */
export function useDesignTalk(
  at: DesignConversationAt,
  options: { readonly enabled?: boolean | undefined } = {},
): DesignTalk {
  const said = useDesignConversation(at, options);
  const write = useWriteAboutDesign(at);
  const toast = useToast();
  const [selectedId, select] = useState<string | null>(null);
  const [about, setAbout] = useState<WritingAbout | null>(null);
  const [isWriting, setWriting] = useState(false);
  const send: DesignTalk["send"] = (comment, onDone) => {
    if (write.isPending) return;
    void write.mutateAsync(comment).then(
      ({ id, replyTo }) => {
        select(replyTo ?? id);
        onDone();
      },
      (error: unknown) =>
        toast.show({
          title: isAppError(error) ? error.message : "Your comment didn’t go. Try again.",
          tone: "danger",
        }),
    );
  };
  return {
    said,
    threads: designThreads(said.items),
    selectedId,
    select,
    about,
    isWriting,
    begin: (next) => {
      setAbout(next);
      setWriting(true);
    },
    stop: () => setWriting(false),
    isSending: write.isPending,
    send,
  };
}
