import { useState } from "react";

import { useApproveHotelIntakeRetention } from "@ampm/api-client";
import type { HotelIntakeRetentionCandidate } from "@ampm/core";
import { Button, Card, Checkbox, ConfirmSheet, Row, Stack, Text, useToast } from "@ampm/ui";

import { refusalMessage } from "./contributors.format";
import {
  approvalText,
  candidateClears,
  candidateLabel,
  retentionEffect,
  retentionTitle,
  type RetentionGroup,
} from "./retention.format";

/** The requests chosen in one category: each by its checkbox, or all at once. */
function useChoice(candidates: readonly HotelIntakeRetentionCandidate[]) {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const live = candidates.filter((candidate) => chosen.has(candidate.requestId));
  const toggle = (id: string, on: boolean): void =>
    setChosen((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const all = live.length === candidates.length;
  const toggleAll = (): void =>
    setChosen(all ? new Set() : new Set(candidates.map((candidate) => candidate.requestId)));
  return { chosen, live, all, toggle, toggleAll, clear: () => setChosen(new Set()) };
}

/** One category's approval: the chosen requests, behind a confirm, then a toast of what it did. */
function useGroupApproval(group: RetentionGroup) {
  const toast = useToast();
  const approve = useApproveHotelIntakeRetention();
  const choice = useChoice(group.candidates);
  const [confirming, setConfirming] = useState(false);
  const confirm = (): void => {
    if (approve.isPending || choice.live.length === 0) return;
    const requestIds = choice.live.map((candidate) => candidate.requestId);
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
            title: refusalMessage(error, "Could not approve the clean-up"),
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
          checked={state.choice.chosen.has(candidate.requestId)}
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
    <Row gap={2} wrap>
      <Button
        variant="secondary"
        size="sm"
        onPress={state.choice.toggleAll}
        testID={`retention-all-${group.category}`}
      >
        {state.choice.all ? "Clear choice" : "Choose all"}
      </Button>
      <Button
        variant="highlight"
        size="sm"
        disabled={count === 0}
        onPress={() => state.setConfirming(true)}
        testID={`retention-approve-${group.category}`}
      >
        {count === 0 ? "Approve clean-up" : `Approve clean-up (${count})`}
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
      title={count === 1 ? "Approve this clean-up?" : `Approve ${count} clean-ups?`}
      description={`${retentionEffect(group.category)} This cannot be undone, and it is recorded in the audit log.`}
      confirmLabel="Approve clean-up"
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
 * One category's candidates (Slice 14d, D-201; plan decision 20): what approving it does, a checkbox
 * per request with what it would clear, and the approval behind a confirm, since it cannot be undone.
 * The server checks each request again and skips one that is no longer due.
 *
 *   <RetentionGroupCard group={group} />
 */
export function RetentionGroupCard({ group }: RetentionGroupCardProps) {
  const state = useGroupApproval(group);
  return (
    <>
      <Card testID={`retention-group-${group.category}`}>
        <Stack gap={3}>
          <Stack gap={1}>
            <Text variant="heading">{retentionTitle(group.category)}</Text>
            <Text variant="bodySmall">{retentionEffect(group.category)}</Text>
          </Stack>
          <CandidateList group={group} state={state} />
          <GroupButtons group={group} state={state} />
        </Stack>
      </Card>
      {/* Outside the card: a sheet inside a glass panel would draw see-through over it. */}
      <GroupConfirm group={group} state={state} />
    </>
  );
}
