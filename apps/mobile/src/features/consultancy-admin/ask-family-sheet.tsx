import { useEffect, useState } from "react";

import { hasDayPassed, indiaDay, isIsoDate } from "@ampm/core";
import { Button, DateInput, Sheet, Stack, Text } from "@ampm/ui";

import { useSendProposal, type ProposalToSend } from "./use-send-proposal";

export interface AskFamilySheetProps extends ProposalToSend {
  readonly open: boolean;
  readonly onClose: () => void;
}

/** What is wrong with the day; nothing with an empty one, which leaves it to the setting. */
function dayFault(day: string, validUntil: string | null): string | undefined {
  if (day === "") return undefined;
  if (!isIsoDate(day)) return "Choose a day, or leave it empty";
  if (hasDayPassed(day, new Date())) return "That day has already passed";
  const isTooLate = validUntil !== null && day > validUntil;
  return isTooLate ? "The offer ends before that day. Choose an earlier one" : undefined;
}

const WHO_IS_ASKED =
  "This is for a wedding, so everyone who approves for the family is asked for their answer.";

/** The day being chosen, emptied each time the sheet opens; its fault shows once a send was blocked by it. */
function useAnswerDay(open: boolean, validUntil: string | null) {
  const [day, setDay] = useState("");
  const [showsFault, setShowsFault] = useState(false);
  useEffect(() => {
    if (!open) return;
    setDay("");
    setShowsFault(false);
  }, [open]);
  const fault = dayFault(day, validUntil);
  const isFine = (): boolean => {
    setShowsFault(fault !== undefined);
    return fault === undefined;
  };
  return { day, setDay, errorText: showsFault ? fault : undefined, isFine };
}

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
