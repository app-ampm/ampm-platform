import { indiaDay, type VersionShareRequest } from "@ampm/core";
import { Button, Callout, DateInput, Sheet, Stack, Text } from "@ampm/ui";

import { useAnswerDay } from "@/features/wedding-approvals/use-answer-day";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { SheetWrite } from "./picture-writes";
import type { ShareBlocker } from "./share-blocker";
import { whatItReplaces, type TeamVersion } from "./version.format";

type AnyVersion = Pick<TeamVersion, "status" | "versionNumber">;

export interface ShareVersionSheetProps {
  /** What the version is of. */
  readonly record: { readonly title: string; readonly versions: readonly AnyVersion[] };
  /** The draft that is shared. */
  readonly draft: AnyVersion;
  /** What the family sees and is asked, in a sentence or two. */
  readonly asks: string;
  /** What keeps the draft from them; null when nothing does. */
  readonly blocker: ShareBlocker | null;
  readonly share: SheetWrite<unknown, VersionShareRequest>;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

function useShare({ record, share, isOpen, onClose }: ShareVersionSheetProps) {
  const change = useSheetChange(onClose);
  const answerDay = useAnswerDay(isOpen);
  const submit = (): void => {
    if (share.isPending || !answerDay.isFine()) return;
    const body = answerDay.day ? { answerBy: answerDay.day } : {};
    change(share, body, () => ({
      title: `The family is asked about ${record.title}`,
      tone: "success",
    }));
  };
  return { answerDay, submit };
}

/** What the family sees, what becomes of the version before it, and what still keeps it from them. */
function BeforeSharing({ asks, record, draft, blocker }: ShareVersionSheetProps) {
  const fixed = `${asks} Once they have it, version ${draft.versionNumber} can’t change.`;
  return (
    <>
      <Text>{[fixed, whatItReplaces(record.versions)].filter(Boolean).join(" ")}</Text>
      {blocker ? (
        <Callout kind="warning" title={blocker.title} testID="share-version-blocked">
          {blocker.text}
        </Callout>
      ) : null}
    </>
  );
}

/**
 * Show a draft to the family and ask for their answer (TW-40, TW-41, AC-09.1): what they see, what becomes of the
 * version before it, and the day AMPM wants to hear by.
 *
 *   <ShareVersionSheet {...{ record: design, draft, asks, blocker, share }} isOpen={isSharing} onClose={close} />
 */
export function ShareVersionSheet(props: ShareVersionSheetProps) {
  const { draft, blocker, share, isOpen, onClose } = props;
  const { answerDay, submit } = useShare(props);
  const ask = (
    <Button
      fullWidth
      icon="send"
      disabled={blocker !== null}
      loading={share.isPending}
      onPress={submit}
      testID="share-version-submit"
    >
      Ask for their yes
    </Button>
  );
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={`Share version ${draft.versionNumber}`}
      footer={ask}
      testID="share-version"
    >
      <Stack gap={4}>
        <BeforeSharing {...props} />
        <DateInput
          label="Answer wanted by"
          value={answerDay.day}
          onChange={answerDay.setDay}
          earliest={indiaDay(new Date())}
          helpText="Leave it empty to give them the usual time."
          errorText={answerDay.errorText}
          testID="share-version-by"
        />
      </Stack>
    </Sheet>
  );
}
