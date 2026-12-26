import { useState } from "react";

import { useHotelInfoRequest, useHotelInfoRequestSubmission, useMe } from "@ampm/api-client";
import type {
  HotelInfoRequestDetail,
  HotelInfoRequestFullView,
  HotelInfoRequestSubmissionView,
  HotelMergeSummary,
} from "@ampm/core";
import {
  Callout,
  Columns,
  EmptyState,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { infoRequestHotelName, requestPlace } from "./info-requests.format";
import { MergeResult } from "./merge-result";
import { MergeReview } from "./merge-review";
import { RequestCard } from "./request-card";
import { ReviewActions } from "./review-actions";
import { ReviewChips } from "./review-chips";
import { ReviewContributors } from "./review-contributors";
import { ReviewCorrections } from "./review-corrections";
import { ReviewFiles } from "./review-files";
import { canRemoveContributor, hasSubmission } from "./review-moves";
import { ReviewSubmission } from "./review-submission";
import { useInfoRequestPermissions } from "./use-info-request-permissions";

interface UnreadProps {
  /** Who is asking, the form or its answers: whichever could not be read. */
  readonly unread: { readonly error: unknown; readonly refetch: () => unknown };
}

/** Said in place of what could not be read: sign in again when the session is over, else try once more. */
function Unread({ unread }: UnreadProps) {
  const goToSignIn = useGoToSignIn();
  return (
    <QueryErrorState
      error={unread.error}
      onRetry={() => void unread.refetch()}
      onSignIn={goToSignIn}
      signIn={{ title: "Sign in to read this form" }}
    />
  );
}

/** What a reader without the submission sees: the form's facts, and why there is no more. */
function SummaryOnly({ request }: { readonly request: HotelInfoRequestDetail }) {
  return (
    <Stack gap={4.5}>
      <Panel title="The form" testID="review-request">
        <RequestCard request={request} canUpdate={false} />
      </Panel>
      <Callout kind="info" title="The Hotel team reads the answers" testID="review-summary-only">
        You see how far the form is, not what the hotel wrote.
      </Callout>
    </Stack>
  );
}

interface LoadedProps {
  readonly request: HotelInfoRequestFullView;
  readonly submission: HotelInfoRequestSubmissionView;
}

/** What the hotel sent: what to do with each answer once someone reads it, then the answers and files. */
function ReviewMain({ request, submission }: LoadedProps) {
  const [merged, setMerged] = useState<HotelMergeSummary | null>(null);
  return (
    <Stack gap={4.5}>
      <ReviewActions request={request} />
      {merged ? <MergeResult summary={merged} /> : null}
      {!merged && request.status === "in_review" ? (
        <MergeReview request={request} onMerged={setMerged} />
      ) : null}
      <ReviewCorrections requestId={request.id} corrections={submission.corrections} />
      <ReviewSubmission answers={submission.answers} />
      <ReviewFiles requestId={request.id} submission={submission} />
    </Stack>
  );
}

/** Beside it: the checks to know of, who filled it in, and the form's own facts and history. */
function ReviewSide({ request, submission }: LoadedProps) {
  return (
    <Stack gap={4.5}>
      <ReviewChips submission={submission} officialWebsite={request.officialWebsite} />
      <ReviewContributors
        requestId={request.id}
        contributors={submission.contributors}
        canRemove={canRemoveContributor(request.status)}
      />
      <Panel title="The form" tone="night" testID="review-request">
        <RequestCard request={request} canUpdate={false} />
      </Panel>
    </Stack>
  );
}

/** The review for a holder of the update key: nothing sent back yet, loading, a failed load, then the two columns. */
function ReviewPanel({ request }: { readonly request: HotelInfoRequestFullView }) {
  const isSentBack = hasSubmission(request.status);
  const submission = useHotelInfoRequestSubmission(request.id, { enabled: isSentBack });
  if (!isSentBack) {
    return (
      <Stack gap={4.5}>
        <Callout kind="info" title="Not sent back yet" testID="review-no-submission">
          The answers show here once the hotel sends its form back.
        </Callout>
        <Panel title="The form" testID="review-request">
          <RequestCard request={request} canUpdate={false} />
        </Panel>
      </Stack>
    );
  }
  if (submission.isPending) {
    return <Skeleton className="h-64 w-full rounded-2xl" testID="review-submission-loading" />;
  }
  if (submission.isError) return <Unread unread={submission} />;
  return (
    <Columns ratios={[2, 1]} gap={4.5} align="start" testID="review-split">
      <ReviewMain key="main" request={request} submission={submission.data} />
      <ReviewSide key="side" request={request} submission={submission.data} />
    </Columns>
  );
}

interface BodyProps {
  readonly detail: ReturnType<typeof useHotelInfoRequest>;
  readonly canRead: boolean;
  readonly canUpdate: boolean;
}

/** The body: signed out, no access, loading, a failed load (offline included), then the form with its review. */
function ReviewScreenBody({ detail, canRead, canUpdate }: BodyProps) {
  const me = useMe();
  // What a role may do is known once `/me` answers: until then nobody is refused, and a failed one is no refusal.
  if (me.isError && me.data === undefined) return <Unread unread={me} />;
  if (me.data !== undefined && !canRead) {
    return <EmptyState icon="lock" title="Your role can’t open this form" />;
  }
  if (detail.isPending) {
    return <Skeleton className="h-64 w-full rounded-2xl" testID="review-loading" />;
  }
  if (detail.isError) return <Unread unread={detail} />;
  const request = detail.data;
  if (canUpdate && "events" in request) return <ReviewPanel request={request} />;
  return <SummaryOnly request={request} />;
}

export interface RequestReviewScreenProps {
  readonly requestId: string;
}

/**
 * Reading a form a hotel sent back (plan §4.6, TW-100, Slice 8b; Admin-Enquiries' two columns): for a
 * holder of the update key (SA, HT), the one next step on the gold band, each value to take or leave once
 * someone reads it (Slice 10b), and the answers as the hotel wrote them; beside them the checks, the people
 * and the form's own facts. A reader of the summary (SM, PM) sees the facts alone. Denial is the list's own
 * 404, never a hidden field.
 *
 *   <RequestReviewScreen requestId={requestId} />
 */
export function RequestReviewScreen({ requestId }: RequestReviewScreenProps) {
  const back = useBackTo("/hotels-admin/requests");
  const { canRead, canUpdate } = useInfoRequestPermissions();
  const detail = useHotelInfoRequest(requestId, { enabled: canRead });
  return (
    <Screen
      width="wide"
      header={
        <ScreenHeader
          onBack={back}
          backLabel="Back to hotel forms"
          title={detail.data ? infoRequestHotelName(detail.data) : "Hotel form"}
          subtitle={detail.data ? requestPlace(detail.data) : undefined}
          testID="review-header"
        />
      }
    >
      <ReviewScreenBody detail={detail} canRead={canRead} canUpdate={canUpdate} />
    </Screen>
  );
}
