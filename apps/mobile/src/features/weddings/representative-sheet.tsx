import { useInviteRepresentativeAgain, useRemoveWeddingRepresentative } from "@ampm/api-client";
import type { WeddingProjectStaffView, WeddingRepresentative } from "@ampm/core";
import { Sheet, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";

import { ChangeStep } from "./change-step";
import { useLast } from "./use-last";
import { usePersonChange } from "./use-person-change";
import { useWeddingPeoplePermissions } from "./use-wedding-people-permissions";
import { invitationResult, removalWords, representativeRole } from "./wedding-people.format";

interface StepProps {
  readonly projectId: string;
  readonly person: WeddingRepresentative;
  readonly onClose: () => void;
}

function InviteAgain({ projectId, person, onClose }: StepProps) {
  const invite = useInviteRepresentativeAgain(projectId);
  const change = usePersonChange(onClose);
  return (
    <ChangeStep
      label="Send the invitation again"
      what="They get a new one, and the earlier one stops working."
      isLoading={invite.isPending}
      onPress={() =>
        change(invite, person.userId, ({ invitation }) => invitationResult(invitation, person.name))
      }
      testID="representative-invite-again"
    />
  );
}

function TakeOff({ projectId, person, onClose }: StepProps) {
  const remove = useRemoveWeddingRepresentative(projectId);
  const change = usePersonChange(onClose);
  return (
    <ChangeStep
      label="Take them off the wedding"
      what={removalWords(person)}
      isDestructive
      isLoading={remove.isPending}
      onPress={() =>
        change(remove, person.userId, () => ({
          title: `${person.name} is off the wedding`,
          tone: "success",
        }))
      }
      testID="representative-remove"
    />
  );
}

export interface RepresentativeSheetProps {
  readonly wedding: WeddingProjectStaffView;
  /** Null while the sheet is closed. */
  readonly person: WeddingRepresentative | null;
  readonly onClose: () => void;
}

/**
 * What can be changed about one of the family's two (D-309): send an unopened invitation again, or take
 * them off, which says first whether their sign-in ends with it.
 *
 *   <RepresentativeSheet wedding={wedding} person={person} onClose={close} />
 */
export function RepresentativeSheet({ wedding, person, onClose }: RepresentativeSheetProps) {
  const { family } = useWeddingPeoplePermissions(wedding);
  const shown = useLast(person);
  const step = shown ? { projectId: wedding.id, person: shown, onClose } : null;
  return (
    <Sheet
      open={person !== null}
      onClose={onClose}
      title={shown?.name ?? ""}
      testID="representative"
    >
      {step ? (
        <Stack gap={5}>
          <Stack gap={2}>
            <Text weight="bold">{representativeRole(step.person)}</Text>
            <FactRows
              items={[
                { key: "email", label: "Email", value: step.person.email },
                { key: "phone", label: "Mobile", value: step.person.phone },
              ]}
            />
          </Stack>
          {family.canInviteAgain && step.person.status === "invited" ? (
            <InviteAgain {...step} />
          ) : null}
          {family.canRemove ? <TakeOff {...step} /> : null}
        </Stack>
      ) : null}
    </Sheet>
  );
}
