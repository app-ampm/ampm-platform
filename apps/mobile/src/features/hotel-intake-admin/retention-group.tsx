import { useState } from "react";

import { useApproveHotelIntakeRetention } from "@ampm/api-client";
import { Button, Checkbox, ConfirmSheet, Row, Stack, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";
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

function CandidateList({
  group,
  state,
}: {
  readonly group: RetentionGroup;
  readonly state: GroupState;
}) {
  return (
    <Stack gap={2}>
      {group.candidates.map((candidate) => (
        <Checkbox
          key={candidate.requestId}
          checked={state.choice.has(candidate.requestId)}
          onCheckedChange={(on) => state.choice.toggle(candidate.requestId, on)}
          label={candidateLabel(candidate)}
          description={candidateClears(candidate)}
          testID={`retention-candidate-${candidate.requestId}`}
        />
      ))}
    </Stack>
  );
}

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
        variant="ink"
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

export interface RetentionGroupCardProps {
  readonly group: RetentionGroup;
}

/**
 * One kind of clean-up (Slice 14d, D-201; plan decision 20): what it takes away, a box to tick for each
 * form with what would go, and the yes behind a second question, since it can't be undone. The server
 * checks each form again and skips one whose time has not come.
 *
 *   <RetentionGroupCard group={group} />
 */
export function RetentionGroupCard({ group }: RetentionGroupCardProps) {
  const state = useGroupApproval(group);
  return (
    <>
      <Panel title={retentionTitle(group.category)} testID={`retention-group-${group.category}`}>
        <Text tone="muted">{retentionEffect(group.category)}</Text>
        <CandidateList group={group} state={state} />
        <GroupButtons group={group} state={state} />
      </Panel>
      <GroupConfirm group={group} state={state} />
    </>
  );
}
