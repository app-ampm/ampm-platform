import type { ReactNode } from "react";

import { useGuestBatch, useMe, type GuestBatchOf } from "@ampm/api-client";
import type { GuestBatch, WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, QueryErrorState } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { PageFigures, type PageFigure } from "@/components/page-figures";
import { GUESTS_OFF } from "@/features/guests/guests.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { PartLoading, WeddingPartScreen } from "@/features/weddings/wedding-part-screen";
import { weddingInvitationsHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { BatchBeside } from "./batch-beside";
import { BatchMessages } from "./batch-messages";
import {
  batchName,
  batchWhen,
  NOT_THEIRS_TO_SEND,
  openedShare,
  percentWords,
} from "./guest-messages.format";

/** What the page is called until the batch is read. */
const TITLE = "What was sent";
const SIGN_IN = "Sign in to see what was sent";
const NOT_FOUND = {
  title: "We couldn’t find this",
  description: "It may be of another wedding, or somebody else’s to look after.",
};

/** The batch in figures: whom it went to, and how far it came. */
function figuresOf({ counts }: GuestBatch): PageFigure[] {
  const { homes, sent, delivered, failed, opened } = counts;
  const share = openedShare(counts);
  return [
    { key: "homes", value: String(homes), note: homes === 1 ? "Home" : "Homes" },
    {
      key: "sent",
      value: String(sent + delivered),
      note: `Sent, ${delivered} known to have arrived`,
    },
    ...(opened === null
      ? []
      : [
          {
            key: "opened",
            value: String(opened),
            note: share === null ? "Opened" : `Opened, ${percentWords(share)} of those sent`,
          },
        ]),
    { key: "failed", value: String(failed), note: "Didn’t arrive", isLate: failed > 0 },
  ];
}

interface BatchPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly batch: GuestBatch;
}

function BatchPage({ wedding, batch }: BatchPageProps) {
  const by = batch.askedBy ? `by ${batch.askedBy.name}` : "by itself";
  const given = { projectId: wedding.id, batch };
  return (
    <>
      <WeddingHead
        wedding={wedding}
        section="invitations"
        record={batchName(batch)}
        line={`${batchWhen(batch, new Date())}, ${by}`}
      />
      <PageFigures figures={figuresOf(batch)} testID="batch-figures" />
      <PageColumns
        look="close"
        main={<BatchMessages {...given} />}
        side={<BatchBeside {...given} />}
      />
    </>
  );
}

/** What the page says until there is a batch to show, or because there is none. */
function NoBatch({ of }: { readonly of: GuestBatchOf }) {
  const { isOff, messages } = useGuestPermissions();
  const isKnown = useMe().data !== undefined;
  const goToSignIn = useGoToSignIn();
  const batch = useGuestBatch(of, { enabled: messages.canRead });
  if (isKnown && !messages.canRead) {
    return <EmptyState {...(isOff ? GUESTS_OFF : NOT_THEIRS_TO_SEND)} testID="sent-not-theirs" />;
  }
  if (!batch.isError) return <PartLoading testID="sent-batch-loading" />;
  return (
    <QueryErrorState
      error={batch.error}
      onRetry={() => void batch.refetch()}
      onSignIn={goToSignIn}
      signIn={{ title: SIGN_IN }}
      notFound={NOT_FOUND}
    />
  );
}

interface SentBodyProps {
  readonly wedding: WeddingProjectStaffView;
  readonly of: GuestBatchOf;
}

function SentBody({ wedding, of }: SentBodyProps) {
  const { messages } = useGuestPermissions();
  const batch = useGuestBatch(of, { enabled: messages.canRead });
  if (messages.canRead && batch.data) return <BatchPage wedding={wedding} batch={batch.data} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="invitations" record={TITLE} />
      <NoBatch of={of} />
    </>
  );
}

export interface SentBatchScreenProps extends GuestBatchOf {
  readonly tabBar?: ReactNode;
}

/**
 * One batch of an invitation (TW-41, D-373): how far it came, whom it did not reach, and the messages somebody of the
 * team sends by hand.
 *
 *   <SentBatchScreen projectId={projectId} batchId={batchId} tabBar={<AppTabBar />} />
 */
export function SentBatchScreen({ projectId, batchId, tabBar }: SentBatchScreenProps) {
  return (
    <WeddingPartScreen
      projectId={projectId}
      section="invitations"
      title={TITLE}
      home={weddingInvitationsHref(projectId)}
      backLabel="Back to the invitations"
      signIn={SIGN_IN}
      notFound={NOT_FOUND}
      tabBar={tabBar}
      testID="sent-batch"
      hasOwnHead
    >
      {(wedding) => <SentBody wedding={wedding} of={{ projectId, batchId }} />}
    </WeddingPartScreen>
  );
}
