import { PROPOSAL_COMMENT_MAX } from "@ampm/core";
import { ChatComposer } from "@ampm/ui";

import { useKeptText } from "@/lib/kept-state";

import type { DesignTalk } from "./use-design-talk";

export interface WriteAboutAllProps {
  readonly talk: DesignTalk;
  readonly versionId: string;
  /** "Write about all of it" */
  readonly placeholder: string;
}

/**
 * The field for a comment on the whole version, which points nowhere: also the way to write for somebody who can't
 * press a place in a picture.
 *
 *   <WriteAboutAll talk={talk} versionId={version.id} placeholder="Write about all of it" />
 */
export function WriteAboutAll({ talk, versionId, placeholder }: WriteAboutAllProps) {
  const [draft, setDraft] = useKeptText(`design-comment-${versionId}`);
  return (
    <ChatComposer
      look="pill"
      value={draft}
      onChangeText={setDraft}
      onSend={(body) => talk.send({ body }, () => setDraft(""))}
      sending={talk.isSending}
      maxLength={PROPOSAL_COMMENT_MAX}
      placeholder={placeholder}
      label={placeholder}
      sendLabel="Send your comment"
      testID="design-comment-all"
    />
  );
}
