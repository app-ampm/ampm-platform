import { useState } from "react";

import { useMe } from "@ampm/api-client";
import type { StaffApproval, WeddingProjectStaffView } from "@ampm/core";
import {
  EmptyState,
  LoadMore,
  Section,
  SectionError,
  Skeleton,
  Stack,
  Text,
  type SectionProps,
} from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { WeddingHead } from "@/features/weddings/wedding-head";
import type { WeddingVerb } from "@/features/weddings/wedding-moves";

import { AnsweredRows } from "./answered-rows";
import { ApprovalSheet, type SheetTarget } from "./approval-sheet";
import { ChangesAsked } from "./changes-asked";
import { OnThePhone, WhoDecides } from "./on-the-phone";
import { mayGetReady, ReadyBand } from "./ready-band";
import { RemindButton } from "./remind-button";
import { TrackerTable, type TrackerTableProps } from "./tracker-table";
import { changesAsked } from "./tracker.format";
import { useApprovalPermissions } from "./use-approval-permissions";
import { useWeddingAsked } from "./use-wedding-asked";

type Asked = ReturnType<typeof useWeddingAsked>;

export interface WeddingApprovalsProps {
  readonly wedding: WeddingProjectStaffView;
  /** Asks about a change of where the wedding stands. */
  readonly onMove: (verb: WeddingVerb) => void;
}

function ApprovalsLoading() {
  return (
    <Stack gap={4.5} testID="approvals-loading">
      <Skeleton className="h-10 w-56 rounded" />
      <Skeleton className="h-72 w-full rounded-md" />
    </Stack>
  );
}

interface AskedPartProps
  extends Pick<TrackerTableProps, "onOpen">, Pick<SectionProps, "title" | "trailing"> {
  readonly list: Asked["waiting"];
  /** Said in place of the list while it is empty. */
  readonly none: string;
  readonly List: (props: TrackerTableProps) => React.ReactNode;
  readonly testID: string;
}

/** One of the page's two lists under its title, with the rest of it a page at a time. */
function AskedPart({ list, none, List, onOpen, testID, ...section }: AskedPartProps) {
  return (
    <Section {...section} testID={testID}>
      {list.items.length === 0 ? (
        <Text tone="muted" className="text-md">
          {none}
        </Text>
      ) : (
        <List approvals={list.items} onOpen={onOpen} />
      )}
      <LoadMore
        hasMore={list.hasMore}
        loading={list.isLoadingMore}
        failed={list.loadMoreError}
        onLoadMore={list.loadMore}
        testID={`${testID}-load-more`}
      />
    </Section>
  );
}

interface PartProps extends Pick<WeddingApprovalsProps, "wedding"> {
  readonly asked: Asked;
  readonly onTarget: (target: SheetTarget) => void;
}

/** What waits for them, with one reminder about all of it, and what they have answered. */
function Lists({ wedding, asked: { waiting, decided }, onTarget }: PartProps) {
  const { canChase } = useApprovalPermissions(wedding);
  const open = ({ id }: StaffApproval): void => onTarget({ approvalId: id, isRecording: false });
  return (
    <>
      <AskedPart
        title="With the family"
        trailing={
          canChase ? <RemindButton projectId={wedding.id} waiting={waiting.items} /> : undefined
        }
        list={waiting}
        none="Nothing waits for them. Everything you asked is answered."
        List={TrackerTable}
        onOpen={open}
        testID="approvals-waiting"
      />
      <AskedPart
        title="Answered"
        list={decided}
        none="Nothing yet. Each answer they give is kept here."
        List={AnsweredRows}
        onOpen={open}
        testID="approvals-decided"
      />
    </>
  );
}

/** Writing down what they said on a call, the changes they wait for, and whose yes it takes. */
function Beside({ wedding, asked, onTarget }: PartProps) {
  const { canRecord } = useApprovalPermissions(wedding);
  const waiting = asked.waiting.items;
  const decided = asked.decided.items;
  const changes = changesAsked(decided);
  const [first, second] = waiting;
  const record = (): void =>
    onTarget({ approvalId: first && !second ? first.id : null, isRecording: true });
  const { data: standing } = asked.standing;
  return (
    <>
      {canRecord && first ? (
        <OnThePhone isQuiet={standing ? mayGetReady(wedding, standing) : false} onRecord={record} />
      ) : null}
      {changes.length > 0 ? <ChangesAsked wedding={wedding} approvals={changes} /> : null}
      <WhoDecides asked={first ? waiting : decided.slice(0, 1)} />
    </>
  );
}

interface TrackerProps extends WeddingApprovalsProps {
  readonly asked: Asked;
}

function Tracker({ wedding, asked, onMove }: TrackerProps) {
  const [target, setTarget] = useState<SheetTarget | null>(null);
  const standing = asked.standing.data;
  if (!standing) return null;
  const waiting = asked.waiting.items;
  const decided = asked.decided.items;
  const part = { wedding, asked, onTarget: setTarget };
  return (
    <>
      <ReadyBand wedding={wedding} standing={standing} onMove={onMove} />
      {waiting.length + decided.length === 0 ? (
        <EmptyState
          title="Nothing asked yet"
          description="Send the family a price, a design, an invitation or a line of the budget, and it waits here for their answer."
          testID="approvals-none"
        />
      ) : (
        <PageColumns
          look="close"
          ratio={1.9}
          main={<Lists {...part} />}
          side={<Beside {...part} />}
          testID="wedding-approvals"
        />
      )}
      <ApprovalSheet {...{ wedding, target, waiting, decided }} onTarget={setTarget} />
    </>
  );
}

function OpenApprovals({ wedding, onMove }: WeddingApprovalsProps) {
  const asked = useWeddingAsked(wedding.id);
  if (asked.error) {
    return <SectionError title="Approvals" error={asked.error} onRetry={asked.refetch} />;
  }
  if (asked.isPending) return <ApprovalsLoading />;
  return <Tracker wedding={wedding} asked={asked} onMove={onMove} />;
}

function ApprovalsBody(props: WeddingApprovalsProps) {
  const { canOpen } = useApprovalPermissions(props.wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <ApprovalsLoading />;
  if (!canOpen) return <EmptyState icon="lock" title="Approvals aren’t part of your role" />;
  return <OpenApprovals {...props} />;
}

/**
 * What a wedding's family has been asked to decide (TW-43, AApprTeam, D-318): what waits and for how long, what they
 * answered, reminding them of all of it at once, and writing down an answer they gave on a call. While the wedding is
 * with the client it says too whether it may start getting ready.
 *
 *   <WeddingApprovals wedding={wedding} onMove={setVerb} />
 */
export function WeddingApprovals(props: WeddingApprovalsProps) {
  return (
    <>
      <WeddingHead wedding={props.wedding} section="approvals" />
      <ApprovalsBody {...props} />
    </>
  );
}
