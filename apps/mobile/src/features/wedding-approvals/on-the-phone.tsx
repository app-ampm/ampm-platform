import type { StaffApproval } from "@ampm/core";
import { Button, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { decidersLine } from "./tracker.format";

export interface OnThePhoneProps {
  /** Another card on the page asks for something already, so this one stays quiet. */
  readonly isQuiet: boolean;
  readonly onRecord: () => void;
}

/** Why an answer is written down here, what the family sees of it, and writing one down (AApprTeam). */
export function OnThePhone({ isQuiet, onRecord }: OnThePhoneProps) {
  return (
    <Panel
      title="They told you on the phone?"
      tone={isQuiet ? "paper" : "ivory"}
      // At 1280 the column is narrow, and the button's words must fit in it.
      className="lg:px-5.5 xl:px-6.5"
      testID="approvals-on-the-phone"
    >
      <Text className="text-md">
        Write it down for them, and add the message or note that shows it. They’ll see that AMPM
        wrote it.
      </Text>
      <Button
        variant={isQuiet ? "secondary" : "primary"}
        fullWidth
        className="mt-2"
        onPress={onRecord}
        testID="approvals-record"
      >
        Write down an answer
      </Button>
    </Panel>
  );
}

/** Whose yes it takes, by the rule of what they were asked. */
export function WhoDecides({ asked }: { readonly asked: readonly StaffApproval[] }) {
  const line = decidersLine(asked);
  if (!line) return null;
  return (
    <Panel title="Who decides" testID="approvals-who-decides">
      <Text className="text-md">{line}</Text>
    </Panel>
  );
}
