import { PROPOSAL_COMMENT_MAX } from "@ampm/core";
import { ChatComposer } from "@ampm/ui";

import type { DesignTalk } from "@/features/designs/use-design-talk";
import { useKeptText } from "@/lib/kept-state";

const LABEL = "Write about all of it";

export interface WriteAboutDesignProps {
  readonly talk: DesignTalk;
  readonly versionId: string;
}

/**
 * The field for a comment on the whole version, which points nowhere: also the way to write for somebody who can't
 * press a place in a picture. The team's own (`WriteAboutAll`) names its button in more words than a phone has room for.
 *
 *   <WriteAboutDesign talk={talk} versionId={version.id} />
 */
export function WriteAboutDesign({ talk, versionId }: WriteAboutDesignProps) {
  const [draft, setDraft] = useKeptText(`design-comment-${versionId}`);
  return (
    <ChatComposer
      look="pill"
      value={draft}
      onChangeText={setDraft}
      onSend={(body) => talk.send({ body }, () => setDraft(""))}
      sending={talk.isSending}
      maxLength={PROPOSAL_COMMENT_MAX}
      placeholder={LABEL}
      label={LABEL}
      sendLabel="Send"
      testID="design-comment-all"
    />
  );
}
