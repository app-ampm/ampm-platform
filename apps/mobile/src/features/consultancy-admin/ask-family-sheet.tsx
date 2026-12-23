import { indiaDay } from "@ampm/core";
import { Button, DateInput, Sheet, Stack, Text } from "@ampm/ui";

import { useAnswerDay } from "@/features/wedding-approvals/use-answer-day";

import { useSendProposal, type ProposalToSend } from "./use-send-proposal";

export interface AskFamilySheetProps extends ProposalToSend {
  readonly open: boolean;
  readonly onClose: () => void;
}

const WHO_IS_ASKED =
  "This is for a wedding, so everyone who approves for the family is asked for their answer.";

/**
 * Sending a proposal on a wedding asks its family to approve it (D-317), so it takes the day AMPM would like
 * an answer by. Left empty, they have the usual time.
 *
 *   <AskFamilySheet {...toSend} open={isAsking} onClose={close} />
 */
export function AskFamilySheet({ open, onClose, ...toSend }: AskFamilySheetProps) {
  const { proposal, callName } = toSend;
  const { day, setDay, errorText, isFine } = useAnswerDay(open, proposal.validUntil);
  const onSent = (): void => {
    onClose();
    toSend.onSent?.();
  };
  const { send, isPending } = useSendProposal({ ...toSend, onSent });
  const submit = (): void => {
    if (isFine()) send(day || undefined);
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Send version ${proposal.versionNumber}`}
      footer={
        <Button fullWidth icon="send" loading={isPending} onPress={submit} testID="ask-family-send">
          {`Send it to ${callName}`}
        </Button>
      }
      testID="ask-family"
    >
      <Stack gap={4}>
        <Text>{WHO_IS_ASKED}</Text>
        <DateInput
          label="Answer wanted by"
          value={day}
          onChange={setDay}
          earliest={indiaDay(new Date())}
          latest={proposal.validUntil ?? undefined}
          helpText="Leave it empty to give them the usual time."
          errorText={errorText}
          testID="ask-family-day"
        />
      </Stack>
    </Sheet>
  );
}
