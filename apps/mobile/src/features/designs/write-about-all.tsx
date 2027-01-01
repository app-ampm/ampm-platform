import { View } from "react-native";

import { PROPOSAL_COMMENT_MAX } from "@ampm/core";
import { ChatComposer } from "@ampm/ui";

import { useKeptText } from "@/lib/kept-state";

import type { DesignTalk } from "./use-design-talk";

export interface WriteAboutAllProps {
  readonly talk: DesignTalk;
  readonly versionId: string;
  /** "Write to the family" */
  readonly placeholder: string;
}

/**
 * The field for a comment on the whole version, which points nowhere: also the way to write for somebody who can't
 * press a place in a picture.
 *
 *   <WriteAboutAll talk={talk} versionId={version.id} placeholder="Write to the family" />
 */
export function WriteAboutAll({ talk, versionId, placeholder }: WriteAboutAllProps) {
  const [draft, setDraft] = useKeptText(`design-comment-${versionId}`);
  return (
    // Named, as the team's page has a second Send, which goes to nobody but the team.
    <View role="group" aria-label={placeholder}>
      <ChatComposer
        look="pill"
        value={draft}
        onChangeText={setDraft}
        onSend={(body) => talk.send({ body }, () => setDraft(""))}
        sending={talk.isSending}
        maxLength={PROPOSAL_COMMENT_MAX}
        placeholder={placeholder}
        label={placeholder}
        testID="design-comment-all"
      />
    </View>
  );
}
