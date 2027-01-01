import { useState } from "react";

import { useApproveHotelIntakeRetention } from "@ampm/api-client";
import type { HotelIntakeRetentionCandidate } from "@ampm/core";
import { Button, ConfirmSheet, Row, useToast } from "@ampm/ui";

import { CleanUpPart, TickRows, type TickRow } from "@/features/retention/clean-up-part";
import { useChoice } from "@/features/retention/use-choice";

import { refusalMessage } from "./contributors.format";
import {
  approvalText,
  candidateClears,
  candidateLabel,
  retentionEffect,
  retentionTitle,
  type RetentionGroup,
} from "./retention.format";

/** One category's approval: the chosen requests, behind a confirm, then a toast of what it did. */
function useGroupApproval(group: RetentionGroup) {
  const toast = useToast();
  const approve = useApproveHotelIntakeRetention();
  const choice = useChoice(group.candidates.map(({ requestId }) => requestId));
  const [confirming, setConfirming] = useState(false);
  const confirm = (): void => {
    if (approve.isPending || choice.live.length === 0) return;
    const requestIds = [...choice.live];
    approve.mutate(
      { category: group.category, requestIds },
      {
        onSuccess: (result) => {
          toast.show({ title: approvalText(result.items), tone: "success" });
          choice.clear();
          setConfirming(false);
        },
        onError: (error) =>
          toast.show({
            title: refusalMessage(error, "We couldn’t clear them"),
            tone: "danger",
          }),
      },
    );
  };
  return { choice, confirming, setConfirming, confirm, pending: approve.isPending };
}

type GroupState = ReturnType<typeof useGroupApproval>;

const rowOf = (candidate: HotelIntakeRetentionCandidate): TickRow => ({
  id: candidate.requestId,
  label: candidateLabel(candidate),
  line: candidateClears(candidate),
  testID: `retention-candidate-${candidate.requestId}`,
});

function GroupButtons({
  group,
  state,
}: {
  readonly group: RetentionGroup;
  readonly state: GroupState;
}) {
  const count = state.choice.live.length;
  return (
    <Row gap={2.5} wrap>
      <Button
        variant="secondary"
        size="sm"
        onPress={state.choice.toggleAll}
        testID={`retention-all-${group.category}`}
      >
        {state.choice.isAll ? "Choose none" : "Choose all"}
      </Button>
      <Button
        variant="destructive"
        size="sm"
        disabled={count === 0}
        onPress={() => state.setConfirming(true)}
        testID={`retention-approve-${group.category}`}
      >
        {count === 0 ? "Clear them" : `Clear ${count}`}
      </Button>
    </Row>
  );
}

function GroupConfirm({
  group,
  state,
}: {
  readonly group: RetentionGroup;
  readonly state: GroupState;
}) {
  const count = state.choice.live.length;
  return (
    <ConfirmSheet
      open={state.confirming}
      onClose={() => state.setConfirming(false)}
      title={count === 1 ? "Clear this one?" : `Clear these ${count}?`}
      description={`${retentionEffect(group.category)} This can’t be undone, and it is kept in the history.`}
      confirmLabel={count === 1 ? "Clear it" : "Clear them"}
      destructive
      loading={state.pending}
      onConfirm={state.confirm}
      testID={`retention-confirm-${group.category}`}
    />
  );
}

export interface RetentionGroupPartProps {
  readonly group: RetentionGroup;
}

/**
 * One kind of clean-up (Slice 14d, D-201; plan decision 20): what it takes away, a box to tick for each
 * form with what would go, and the yes behind a second question, since it can't be undone. The server
 * checks each form again and skips one whose time has not come.
 *
 *   <RetentionGroupPart group={group} />
 */
export function RetentionGroupPart({ group }: RetentionGroupPartProps) {
  const state = useGroupApproval(group);
  return (
    <>
      <CleanUpPart
        title={retentionTitle(group.category)}
        intro={retentionEffect(group.category)}
        toDecide={group.candidates.length}
        testID={`retention-group-${group.category}`}
      >
        <TickRows rows={group.candidates.map(rowOf)} choice={state.choice} />
        <GroupButtons group={group} state={state} />
      </CleanUpPart>
      <GroupConfirm group={group} state={state} />
    </>
  );
}
