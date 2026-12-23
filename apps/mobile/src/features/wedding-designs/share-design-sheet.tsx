import { useShareDesignVersion } from "@ampm/api-client";
import { indiaDay, type DesignDetail, type DesignVersion } from "@ampm/core";
import { Button, Callout, DateInput, Sheet, Stack, Text } from "@ampm/ui";

import { useAnswerDay } from "@/features/wedding-approvals/use-answer-day";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { shareBlocker } from "./share-blocker";

export interface ShareDesignSheetProps {
  readonly projectId: string;
  readonly design: DesignDetail;
  /** The draft that is shared. */
  readonly draft: DesignVersion;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** What the family is asked, and what becomes of the version before it. */
function aboutWords({ design: { versions }, draft }: ShareDesignSheetProps): string {
  const { length } = draft.pictures;
  const what = length === 1 ? "the picture" : `the ${length} pictures`;
  const asked = `They see ${what} and the words beside ${length === 1 ? "it" : "them"}, and say yes, ask for changes or say no. It can’t change after that.`;
  const waiting = versions.find(({ status }) => status === "shared");
  if (waiting) {
    return `${asked} It takes the place of version ${waiting.versionNumber}, which they’re deciding on.`;
  }
  const agreed = versions.find(({ status }) => status === "approved");
  return agreed
    ? `${asked} Version ${agreed.versionNumber}, which they said yes to, stands until they say yes to this one.`
    : asked;
}

function useShare({ projectId, design, draft, isOpen, onClose }: ShareDesignSheetProps) {
  const share = useShareDesignVersion({ projectId, designId: design.id, versionId: draft.id });
  const change = useSheetChange(onClose);
  const answerDay = useAnswerDay(isOpen);
  const submit = (): void => {
    if (share.isPending || !answerDay.isFine()) return;
    const body = answerDay.day ? { answerBy: answerDay.day } : {};
    change(share, body, () => ({
      title: `The family is asked about ${design.title}`,
      tone: "success",
    }));
  };
  return { answerDay, submit, isPending: share.isPending };
}

/**
 * Show a draft to the family and ask for their answer (TW-40, AC-09.1): what they see, what becomes of the version
 * before it, and the day AMPM wants to hear by.
 *
 *   <ShareDesignSheet {...{ projectId, design, draft }} isOpen={isSharing} onClose={close} />
 */
export function ShareDesignSheet(props: ShareDesignSheetProps) {
  const { draft, isOpen, onClose } = props;
  const { answerDay, submit, isPending } = useShare(props);
  const blocker = shareBlocker(draft);
  const title = `Share version ${draft.versionNumber}`;
  const ask = (
    <Button
      fullWidth
      icon="send"
      disabled={blocker !== null}
      loading={isPending}
      onPress={submit}
      testID="share-design-submit"
    >
      Ask for their yes
    </Button>
  );
  return (
    <Sheet open={isOpen} onClose={onClose} title={title} footer={ask} testID="share-design">
      <Stack gap={4}>
        <Text>{aboutWords(props)}</Text>
        {blocker ? (
          <Callout kind="warning" title={blocker.title} testID="share-design-blocked">
            {blocker.text}
          </Callout>
        ) : null}
        <DateInput
          label="Answer wanted by"
          value={answerDay.day}
          onChange={answerDay.setDay}
          earliest={indiaDay(new Date())}
          helpText="Leave it empty to give them the usual time."
          errorText={answerDay.errorText}
          testID="share-design-by"
        />
      </Stack>
    </Sheet>
  );
}
