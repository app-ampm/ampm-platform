import { useState } from "react";

import { useGuestReminders, useSetGuestReminders } from "@ampm/api-client";
import type { GuestReminders, InvitationListItem } from "@ampm/core";
import { Button, Row, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { PartGate } from "@/components/part-gate";
import { StatusMark } from "@/components/status-mark";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { reminderFacts, remindersReady, rhythmWords } from "./reminders.format";
import { RemindersSheet } from "./reminders-sheet";

interface RemindersProps {
  readonly projectId: string;
  readonly reminders: GuestReminders;
  readonly ready: readonly InvitationListItem[];
}

/** Why there is nothing to switch on; null once there is. */
function whyNot({ policy }: GuestReminders, ready: readonly InvitationListItem[]): string | null {
  if (policy.times === 0) return "AMPM’s rules send none, for any wedding.";
  if (ready.length === 0) {
    return "Add an invitation that is a reminder, and have the family say yes to it first.";
  }
  return null;
}

function StopButton({ projectId }: Pick<RemindersProps, "projectId">) {
  const set = useSetGuestReminders(projectId);
  const change = useSheetChange(() => undefined);
  const stop = (): void => {
    if (set.isPending) return;
    change(set, { invitationId: null }, () => ({ title: "No reminder goes any more" }));
  };
  return (
    <Button variant="link" loading={set.isPending} onPress={stop} testID="reminders-stop">
      Stop them
    </Button>
  );
}

/** For whoever sends: switch them on, choose others, or stop them. */
function Actions({ projectId, reminders, ready }: RemindersProps) {
  const [isChoosing, setChoosing] = useState(false);
  const isOn = reminders.invitation !== null;
  const reason = whyNot(reminders, ready);
  return (
    <Stack gap={3}>
      {reason ? (
        <Text tone="muted" className="text-md">
          {reason}
        </Text>
      ) : null}
      <Row gap={5} wrap>
        {reason ? null : (
          <Button
            variant={isOn ? "link" : "secondary"}
            onPress={() => setChoosing(true)}
            testID="reminders-choose"
          >
            {isOn ? "Change" : "Switch them on"}
          </Button>
        )}
        {isOn ? <StopButton projectId={projectId} /> : null}
      </Row>
      <RemindersSheet
        isOpen={isChoosing}
        projectId={projectId}
        reminders={reminders}
        ready={ready}
        onClose={() => setChoosing(false)}
      />
    </Stack>
  );
}

function Loaded(props: RemindersProps) {
  const { reminders } = props;
  const { messages } = useGuestPermissions();
  const isOn = reminders.invitation !== null;
  return (
    <Panel title="Reminders" trailing={<StatusMark {...(isOn ? ON : OFF)} />} testID="reminders">
      <Stack gap={4}>
        {isOn ? (
          <FactRows isNarrow items={reminderFacts(reminders, new Date())} />
        ) : (
          <Text className="text-md">
            {`AMPM can remind the homes that haven’t answered, without anybody pressing a button: ${rhythmWords(reminders.policy).toLowerCase()}.`}
          </Text>
        )}
        {messages.canSend ? <Actions {...props} /> : null}
      </Stack>
    </Panel>
  );
}

const ON = { label: "On", tone: "success" } as const;
const OFF = { label: "Off", tone: "neutral" } as const;

export interface RemindersPanelProps {
  readonly projectId: string;
  /** Every invitation of the wedding, to choose a reminder from. */
  readonly invitations: readonly InvitationListItem[];
}

/**
 * The reminders that go to a wedding's guests by themselves (TW-41, D-375): off until the RSVP team or the Super Admin
 * chooses one the family said yes to; then which goes, how often, and to how many homes next.
 *
 *   <RemindersPanel projectId={wedding.id} invitations={items} />
 */
export function RemindersPanel({ projectId, invitations }: RemindersPanelProps) {
  const { messages } = useGuestPermissions();
  const reminders = useGuestReminders(projectId, { enabled: messages.canRead });
  if (!messages.canRead) return null;
  return (
    <PartGate title="Reminders" query={reminders} testID="reminders">
      {(read) => (
        <Loaded projectId={projectId} reminders={read} ready={remindersReady(invitations)} />
      )}
    </PartGate>
  );
}
