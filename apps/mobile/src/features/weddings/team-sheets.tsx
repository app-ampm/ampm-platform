import { useState } from "react";
import { useRouter } from "expo-router";

import {
  useAddToWeddingTeam,
  useLetOpenIdentity,
  useMe,
  useRemoveFromWeddingTeam,
  useUpdateWedding,
  useWeddingTeamOptions,
} from "@ampm/api-client";
import type { WeddingProjectStaffView, WeddingTeamMember, WeddingTeamOptionList } from "@ampm/core";
import { Button, QueryErrorState, Select, Sheet, Skeleton, Stack, Text } from "@ampm/ui";

import { ChangeStep } from "./change-step";
import { useLast } from "./use-last";
import { useSheetChange } from "./use-sheet-change";
import { useWeddingPeoplePermissions } from "./use-wedding-people-permissions";
import { leavingWords, teamRoles } from "./wedding-people.format";

/** From here the names are searched rather than read through. */
const SEARCH_FROM = 8;

interface SheetTarget {
  readonly wedding: WeddingProjectStaffView;
  readonly onClose: () => void;
}

type Staff = WeddingTeamOptionList["items"];

/** The choice and its button together: both are gone with the sheet, so each opening starts empty. */
function TeamChoice({ wedding, onClose, staff }: SheetTarget & { readonly staff: Staff }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [isTried, setIsTried] = useState(false);
  const add = useAddToWeddingTeam(wedding.id);
  const change = useSheetChange(onClose);
  const submit = (): void => {
    const chosen = staff.find(({ id }) => id === userId);
    if (!chosen) return setIsTried(true);
    change(add, chosen.id, () => ({ title: `${chosen.name} is on the team`, tone: "success" }));
  };
  return (
    <Stack gap={4}>
      <Text>They can open this wedding from then on, as far as their role goes. We tell them.</Text>
      <Select
        label="Who"
        required
        value={userId}
        options={staff.map((person) => ({
          value: person.id,
          label: person.name,
          description: teamRoles(person),
        }))}
        onChange={setUserId}
        placeholder="Choose someone"
        searchable={staff.length >= SEARCH_FROM}
        errorText={isTried && userId === null ? "Choose who it is" : undefined}
        testID="team-who"
      />
      <Button fullWidth loading={add.isPending} onPress={submit} testID="team-submit">
        Add them
      </Button>
    </Stack>
  );
}

function AddToTeamBody(target: SheetTarget) {
  const staff = useWeddingTeamOptions(target.wedding.id);
  if (staff.isError) {
    return <QueryErrorState error={staff.error} onRetry={() => void staff.refetch()} />;
  }
  if (staff.isPending) return <Skeleton className="h-13 w-full" />;
  if (staff.data.items.length === 0) {
    return <Text>Everyone who works on weddings is on this team.</Text>;
  }
  return <TeamChoice {...target} staff={staff.data.items} />;
}

/**
 * Put someone at AMPM on a wedding's team (D-309).
 *
 *   <AddToTeamSheet wedding={wedding} open={isAdding} onClose={close} />
 */
export function AddToTeamSheet({ open, ...target }: SheetTarget & { readonly open: boolean }) {
  return (
    <Sheet open={open} onClose={target.onClose} title="Add to the team" testID="add-to-team">
      {open ? <AddToTeamBody {...target} /> : null}
    </Sheet>
  );
}

interface MemberProps extends SheetTarget {
  readonly member: WeddingTeamMember;
}

const useIsSelf = ({ userId }: WeddingTeamMember): boolean =>
  useMe().data?.principal.userId === userId;

/** Makes them the one who runs it; whoever did stays on the team. */
function HandOver({ wedding, member, onClose }: MemberProps) {
  const isSelf = useIsSelf(member);
  const update = useUpdateWedding(wedding.id);
  const change = useSheetChange(onClose);
  return (
    <ChangeStep
      label={isSelf ? "Run this wedding yourself" : "Let them run this wedding"}
      what={`${isSelf ? "You" : "They"} take it over from ${wedding.projectLead.name}, who stays on the team.`}
      isLoading={update.isPending}
      onPress={() =>
        change(update, { projectLeadUserId: member.userId }, () => ({
          title: isSelf ? "You run this wedding now" : `${member.name} runs this wedding now`,
          tone: "success",
        }))
      }
      testID="team-hand-over"
    />
  );
}

/** Lets them open the guests' identity documents on this wedding, or no longer (P-5, D-392). */
function LetOpenIdentity({ wedding, member, onClose }: MemberProps) {
  const allow = useLetOpenIdentity(wedding.id);
  const change = useSheetChange(onClose);
  const isAllowed = !member.readsIdentity;
  return (
    <ChangeStep
      label={
        isAllowed ? "Let them open identity documents" : "Stop them opening identity documents"
      }
      what={
        isAllowed
          ? "Guests’ passports and voter IDs, on this wedding only. We tell every Super Admin each time one is opened."
          : "They open guests’ passports and voter IDs on this wedding. That ends at once."
      }
      isLoading={allow.isPending}
      onPress={() =>
        change(allow, { userId: member.userId, isAllowed }, () => ({
          title: isAllowed
            ? `${member.name} can open identity documents`
            : `${member.name} can’t open identity documents any more`,
          tone: "success",
        }))
      }
      testID="team-identity"
    />
  );
}

/** Taking yourself off closes the page you are on, unless you see every wedding. */
function TakeOff({ wedding, member, onClose }: MemberProps) {
  const router = useRouter();
  const isSelf = useIsSelf(member);
  const remove = useRemoveFromWeddingTeam(wedding.id);
  const change = useSheetChange(() => {
    onClose();
    if (isSelf && !member.seesEveryWedding) router.replace("/weddings");
  });
  return (
    <ChangeStep
      label={isSelf ? "Take yourself off the team" : "Take them off the team"}
      what={leavingWords(member, isSelf)}
      isDestructive
      isLoading={remove.isPending}
      onPress={() =>
        change(remove, member.userId, () => ({
          title: isSelf ? "You’re off the team" : `${member.name} is off the team`,
          tone: "success",
        }))
      }
      testID="team-remove"
    />
  );
}

export interface TeamMemberSheetProps extends SheetTarget {
  /** Null while the sheet is closed. */
  readonly member: WeddingTeamMember | null;
}

/**
 * What can be changed about one of the team (Admin-Members' "Change"): give them the wedding to run, or
 * take them off it, or let them open identity documents. Whoever runs it has only the last: the rest is changed by
 * giving it to someone else.
 *
 *   <TeamMemberSheet wedding={wedding} member={member} onClose={close} />
 */
export function TeamMemberSheet({ wedding, member, onClose }: TeamMemberSheetProps) {
  const { team } = useWeddingPeoplePermissions(wedding);
  const shown = useLast(member);
  return (
    <Sheet open={member !== null} onClose={onClose} title={shown?.name ?? ""} testID="team-member">
      {shown ? (
        <Stack gap={5}>
          <Text weight="bold">{teamRoles(shown)}</Text>
          {team.canLetIdentity && shown.mayBeGivenIdentity ? (
            <LetOpenIdentity wedding={wedding} member={shown} onClose={onClose} />
          ) : null}
          {team.canHandOver && shown.canLead && !shown.isLead ? (
            <HandOver wedding={wedding} member={shown} onClose={onClose} />
          ) : null}
          {team.canRemove && !shown.isLead ? (
            <TakeOff wedding={wedding} member={shown} onClose={onClose} />
          ) : null}
        </Stack>
      ) : null}
    </Sheet>
  );
}
