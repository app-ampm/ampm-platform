import { useRouter } from "expo-router";

import { useHotelInfoRequest, useHotelInfoRequestSubmission } from "@ampm/api-client";
import type { HotelInfoRequestFullView } from "@ampm/core";
import {
  Callout,
  Card,
  EmptyState,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
} from "@ampm/ui";

import { RequestCard } from "./request-card";
import { ReviewActions } from "./review-actions";
import { ReviewChips } from "./review-chips";
import { ReviewContributors } from "./review-contributors";
import { ReviewCorrections } from "./review-corrections";
import { ReviewFiles } from "./review-files";
import { canRemoveContributor, hasSubmission } from "./review-moves";
import { ReviewSubmission } from "./review-submission";
import { useInfoRequestPermissions } from "./use-info-request-permissions";

/** The review for a holder of the update key: chips, moves, people, corrections, then the answers. */
function ReviewPanel({ request }: { readonly request: HotelInfoRequestFullView }) {
  const submission = useHotelInfoRequestSubmission(request.id, {
    enabled: hasSubmission(request.status),
  });
  if (!hasSubmission(request.status)) {
    return (
      <Callout kind="info" title="No submission yet" testID="review-no-submission">
        The hotel has not submitted the form. Its answers appear here once they do.
      </Callout>
    );
  }
  if (submission.isPending) {
    return <Skeleton className="h-64 w-full" testID="review-submission-loading" />;
  }
  if (submission.isError) {
    return <QueryErrorState error={submission.error} onRetry={submission.refetch} blur={false} />;
  }
  const data = submission.data;
  return (
    <Stack gap={4}>
      <ReviewChips submission={data} officialWebsite={request.officialWebsite} />
      <ReviewActions request={request} />
      <ReviewContributors
        requestId={request.id}
        contributors={data.contributors}
        canRemove={canRemoveContributor(request.status)}
      />
      <ReviewCorrections corrections={data.corrections} />
      <ReviewSubmission answers={data.answers} />
      <ReviewFiles requestId={request.id} submission={data} />
    </Stack>
  );
}

interface BodyProps {
  readonly detail: ReturnType<typeof useHotelInfoRequest>;
  readonly canRead: boolean;
  readonly canUpdate: boolean;
}

/** The body: no access, loading, a failed load (offline included), then the request with its review. */
function ReviewScreenBody({ detail, canRead, canUpdate }: BodyProps) {
  if (!canRead) {
    return <EmptyState icon="alert-triangle" title="This request isn't available to your role" />;
  }
  if (detail.isPending) return <Skeleton className="h-64 w-full" testID="review-loading" />;
  if (detail.isError) {
    return <QueryErrorState error={detail.error} onRetry={detail.refetch} blur={false} />;
  }
  const request = detail.data;
  const full = "events" in request ? request : null;
  return (
    <Stack gap={4}>
      <Card padding="sm" testID="review-request">
        <RequestCard request={request} canUpdate={false} />
      </Card>
      {canUpdate && full ? (
        <ReviewPanel request={full} />
      ) : (
        <Callout kind="info" title="Request only" testID="review-summary-only">
          You can see this request. Its submitted answers are available to the Hotel team.
        </Callout>
      )}
    </Stack>
  );
}

export interface RequestReviewScreenProps {
  readonly requestId: string;
}

/**
 * The staff review of one submitted hotel information request (plan §4.6, TW-100, Slice 8b): a detail
 * screen with a back button to the inbox, the request's facts and history, then — for a holder of the
 * update key (SA, HT) — the header chips, the review moves, the people and corrections, and the submitted
 * answers read-only (the merge is Slice 10). A reader of the summary (SM, PM) sees the request alone: the
 * submission has one audience. Denial is the inbox's own 404, never a hidden field.
 *
 *   <RequestReviewScreen requestId={requestId} />
 */
export function RequestReviewScreen({ requestId }: RequestReviewScreenProps) {
  const router = useRouter();
  const { canRead, canUpdate } = useInfoRequestPermissions();
  const detail = useHotelInfoRequest(requestId, { enabled: canRead });
  return (
    <Screen
      width="wide"
      header={
        <ScreenHeader
          onBack={() => router.back()}
          backLabel="Inbox"
          title={detail.data?.reference ?? "Request"}
          testID="review-header"
        />
      }
    >
      <ReviewScreenBody detail={detail} canRead={canRead} canUpdate={canUpdate} />
    </Screen>
  );
}
