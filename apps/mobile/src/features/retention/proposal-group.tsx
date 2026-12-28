import { useState } from "react";

import { useApproveRetention } from "@ampm/api-client";
import type { RetentionPolicy, RetentionProposal } from "@ampm/core";
import { Button, Checkbox, ConfirmSheet, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { KeepLongerSheet } from "./keep-longer-sheet";
import {
  BACKUP_WORDS,
  clearedWords,
  proposalEffect,
  proposalIntro,
  proposalLine,
  proposalTitle,
  type ProposalGroupItems,
} from "./proposals.format";
import { useChoice, type Choice } from "./use-choice";

/** What is ticked, and which of the two questions about it is open. */
function useAnswering({ items }: ProposalGroupItems) {
  const open = items.filter(({ isGoing }) => !isGoing);
  // One that somebody chose to keep is ticked by hand alone.
  const choice = useChoice(
    open.map(({ id }) => id),
    open.filter(({ kept }) => kept === null).map(({ id }) => id),
  );
  const [asks, setAsks] = useState<"clear" | "keep" | null>(null);
  const close = (): void => setAsks(null);
  const done = (): void => {
    choice.clear();
    close();
  };
  const approve = useApproveRetention();
  const send = useSheetChange(done);
  const confirm = (): void => {
    if (approve.isPending || choice.live.length === 0) return;
    send(approve, { ids: [...choice.live] }, (result) => clearedWords(result.items));
  };
  return { open, choice, asks, setAsks, close, done, confirm, isClearing: approve.isPending };
}

type Answering = ReturnType<typeof useAnswering>;

function ProposalList({
  open,
  choice,
}: {
  readonly open: readonly RetentionProposal[];
  readonly choice: Choice;
}) {
  return (
    <Stack gap={2}>
      {open.map((proposal) => (
        <Checkbox
          key={proposal.id}
          checked={choice.has(proposal.id)}
          onCheckedChange={(on) => choice.toggle(proposal.id, on)}
          label={proposal.subject}
          description={proposalLine(proposal)}
          testID={`retention-proposal-${proposal.id}`}
        />
      ))}
    </Stack>
  );
}

function AnswerButtons({ kind, it }: { readonly kind: string; readonly it: Answering }) {
  const { length: count } = it.choice.live;
  return (
    <Row gap={2.5} wrap>
      {it.choice.hasAll ? (
        <Button
          variant="secondary"
          size="sm"
          onPress={it.choice.toggleAll}
          testID={`retention-all-${kind}`}
        >
          {it.choice.isAll ? "Choose none" : "Choose all"}
        </Button>
      ) : null}
      <Button
        variant="secondary"
        size="sm"
        disabled={count === 0}
        onPress={() => it.setAsks("keep")}
        testID={`retention-longer-${kind}`}
      >
        Keep longer
      </Button>
      <Button
        variant="ink"
        size="sm"
        disabled={count === 0}
        onPress={() => it.setAsks("clear")}
        testID={`retention-approve-${kind}`}
      >
        {count === 0 ? "Delete them" : `Delete ${count}`}
      </Button>
    </Row>
  );
}

/** Those somebody said yes to that could not all be deleted yet. */
function Going({ items }: Pick<ProposalGroupItems, "items">) {
  return items
    .filter(({ isGoing }) => isGoing)
    .map(({ id, subject }) => (
      <Text key={id} testID={`retention-going-${id}`}>
        {subject}: agreed, and not all gone yet. We try again every night.
      </Text>
    ));
}

export interface ProposalGroupProps {
  readonly group: ProposalGroupItems;
  readonly periods: RetentionPolicy;
}

/**
 * One kind of what AMPM kept long enough (AC-15.8, AC-27.3, D-395): what a yes takes away, a box to tick for each wedding
 * or lead, and the two answers: they go for good, behind a second question, or they stay longer for a reason.
 *
 *   <ProposalGroup group={group} periods={periods} />
 */
export function ProposalGroup({ group, periods }: ProposalGroupProps) {
  const it = useAnswering(group);
  const { kind } = group;
  const { length: count } = it.choice.live;
  return (
    <>
      <Panel title={proposalTitle(kind)} testID={`retention-group-${kind}`}>
        <Text tone="muted">{proposalIntro(kind, periods)}</Text>
        <Going items={group.items} />
        {it.open.length > 0 ? (
          <>
            <ProposalList open={it.open} choice={it.choice} />
            <AnswerButtons kind={kind} it={it} />
          </>
        ) : null}
      </Panel>
      <ConfirmSheet
        open={it.asks === "clear"}
        onClose={it.close}
        title={count === 1 ? "Delete this for good?" : `Delete these ${count} for good?`}
        description={`${proposalEffect(kind)} ${BACKUP_WORDS} This can’t be undone. The history says who agreed.`}
        confirmLabel="Delete for good"
        destructive
        loading={it.isClearing}
        onConfirm={it.confirm}
        testID={`retention-confirm-${kind}`}
      />
      <KeepLongerSheet
        kind={kind}
        ids={it.choice.live}
        isOpen={it.asks === "keep"}
        onClose={it.close}
        onKept={it.done}
      />
    </>
  );
}
