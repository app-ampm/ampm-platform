import { useState } from "react";
import { View } from "react-native";

import { useMe } from "@ampm/api-client";
import type { StaffApproval, WeddingProjectStaffView } from "@ampm/core";
import {
  Button,
  Columns,
  EmptyState,
  LoadMore,
  SectionError,
  Skeleton,
  Stack,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import type { WeddingVerb } from "@/features/weddings/wedding-moves";

import { ApprovalSheet, type SheetTarget } from "./approval-sheet";
import { ChangesAsked } from "./changes-asked";
import { ReadyBand } from "./ready-band";
import { RemindButton } from "./remind-button";
import { TrackerHeader, type TrackerView } from "./tracker-header";
import { TrackerRows } from "./tracker-rows";
import { TrackerTable } from "./tracker-table";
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
      <Skeleton className="h-12 w-72 rounded-2xl" />
      <Skeleton className="h-72 w-full rounded-3xl" />
    </Stack>
  );
}

interface ListProps {
  readonly asked: Asked;
  readonly view: TrackerView;
  readonly onOpen: (approval: StaffApproval) => void;
}

const NONE: Readonly<Record<TrackerView, { title: string; description: string }>> = {
  waiting: { title: "Nothing waits for them", description: "Everything you asked is answered." },
  decided: { title: "Nothing decided yet", description: "Each answer they give is kept here." },
  all: {
    title: "Nothing asked yet",
    description:
      "Share a hotel’s proposal from its enquiry or a vendor’s price from its page, and it waits here for their answer.",
  },
};

/** What the chip asks for: what waits comes before what is decided. */
function TrackerList({ asked: { waiting, decided }, view, onOpen }: ListProps) {
  const isTable = useLayoutAt("md");
  const shown = { waiting: [waiting], decided: [decided], all: [waiting, decided] }[view];
  const approvals = shown.flatMap(({ items }) => items);
  const more = shown.find(({ hasMore }) => hasMore);
  if (approvals.length === 0) {
    return <EmptyState {...NONE[view]} icon="check-circle" testID="approvals-none" />;
  }
  const List = isTable ? TrackerTable : TrackerRows;
  return (
    <Stack gap={4.5}>
      <List approvals={approvals} onOpen={onOpen} />
      <LoadMore
        hasMore={more !== undefined}
        loading={more?.isLoadingMore ?? false}
        failed={more?.loadMoreError ?? false}
        onLoadMore={() => more?.loadMore()}
        testID="approvals-load-more"
      />
    </Stack>
  );
}

/** Why an answer is written down here, and what the family sees of it. */
function OnThePhone() {
  return (
    <Panel title="A yes on the phone" tone="night" testID="approvals-on-the-phone">
      <Text tone="muted">
        If one of them says yes on a call or in a message, write it down here with who, when and
        how. The family sees that AMPM wrote it down for them.
      </Text>
    </Panel>
  );
}

interface ActionsProps extends Pick<WeddingApprovalsProps, "wedding"> {
  readonly waiting: readonly StaffApproval[];
  readonly onRecord: (target: SheetTarget) => void;
}

/** Write an answer down for someone, and remind them all, for those who may. */
function Actions({ wedding, waiting, onRecord }: ActionsProps) {
  const { canChase, canRecord } = useApprovalPermissions(wedding);
  const [first, second] = waiting;
  const record = (): void =>
    onRecord({ approvalId: first && !second ? first.id : null, isRecording: true });
  return (
    <View className="w-full gap-2.5 md:w-auto md:flex-row md:gap-3">
      {canRecord && first ? (
        <Button
          variant="secondary"
          icon="edit"
          fullWidth
          onPress={record}
          testID="approvals-record"
        >
          Record a yes they gave us
        </Button>
      ) : null}
      {canChase ? <RemindButton projectId={wedding.id} waiting={waiting} /> : null}
    </View>
  );
}

interface TrackerProps extends WeddingApprovalsProps {
  readonly asked: Asked;
}

function Tracker({ wedding, asked, onMove }: TrackerProps) {
  const { canRecord } = useApprovalPermissions(wedding);
  const [view, setView] = useState<TrackerView>("all");
  const [target, setTarget] = useState<SheetTarget | null>(null);
  const standing = asked.standing.data;
  if (!standing) return null;
  const waiting = asked.waiting.items;
  const decided = asked.decided.items;
  const changes = changesAsked(decided);
  return (
    <Stack gap={4.5} testID="wedding-approvals">
      <ReadyBand wedding={wedding} standing={standing} onMove={onMove} />
      <TrackerHeader
        counts={standing.counts}
        view={view}
        onView={setView}
        actions={<Actions wedding={wedding} waiting={waiting} onRecord={setTarget} />}
      />
      <TrackerList
        asked={asked}
        view={view}
        onOpen={({ id }) => setTarget({ approvalId: id, isRecording: false })}
      />
      <Columns ratios={[1, 1]} gap={4.5}>
        {changes.length > 0 ? <ChangesAsked wedding={wedding} approvals={changes} /> : null}
        {canRecord && waiting.length > 0 ? <OnThePhone /> : null}
      </Columns>
      <ApprovalSheet {...{ wedding, target, waiting, decided }} onTarget={setTarget} />
    </Stack>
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

/**
 * What a wedding's family has been asked to decide (TW-43, Admin-Approvals, D-318): what waits and for how
 * long, what they answered, reminding them of all of it at once, and writing down an answer they gave on a
 * call. While the wedding is with the client it says too whether it may start getting ready.
 *
 *   <WeddingApprovals wedding={wedding} onMove={setVerb} />
 */
export function WeddingApprovals(props: WeddingApprovalsProps) {
  const { canOpen } = useApprovalPermissions(props.wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <ApprovalsLoading />;
  if (!canOpen) return <EmptyState icon="lock" title="Approvals aren’t part of your role" />;
  return <OpenApprovals {...props} />;
}
