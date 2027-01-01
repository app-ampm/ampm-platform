import { useHotelInfoRequest, useHotelInfoRequestSubmission, useMe } from "@ampm/api-client";
import {
  capitalised,
  type HotelInfoRequestDetail,
  type HotelInfoRequestFullView,
} from "@ampm/core";
import { EmptyState, QueryErrorState, Screen, ScreenHeader, Skeleton, Stack } from "@ampm/ui";

import { NotePanel, type NotePanelProps } from "@/components/note-panel";
import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { infoRequestHotelName, infoRequestKindLabel } from "./info-requests.format";
import { RequestCard } from "./request-card";
import { requestPlace } from "./requests-list.format";
import { ReviewLoaded } from "./review-loaded";
import { hasSubmission } from "./review-moves";
import { ReviewSteps } from "./review-steps";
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

interface FactsOnlyProps extends Omit<NotePanelProps, "children"> {
  readonly request: HotelInfoRequestDetail;
}

/** The form's own facts, and beside them why its answers are not here. */
function FactsOnly({ request, ...note }: FactsOnlyProps) {
  return (
    <PageColumns
      look="close"
      isSideFirst
      main={
        <Panel title="The form" testID="review-request">
          <RequestCard request={request} canUpdate={false} />
        </Panel>
      }
      side={<NotePanel {...note} />}
    />
  );
}

const Loading = ({ testID }: { readonly testID: string }) => (
  <Skeleton className="h-64 w-full rounded-md" testID={testID} />
);

/** The review for a holder of the update key: nothing sent back yet, loading, a failed load, then the two columns. */
function ReviewPanel({ request }: { readonly request: HotelInfoRequestFullView }) {
  const isSentBack = hasSubmission(request.status);
  const submission = useHotelInfoRequestSubmission(request.id, { enabled: isSentBack });
  if (!isSentBack) {
    return (
      <FactsOnly
        request={request}
        icon="alert-circle"
        title="Not sent back yet"
        text="The answers show here once the hotel sends its form back."
        testID="review-no-submission"
      />
    );
  }
  if (submission.isPending) return <Loading testID="review-submission-loading" />;
  if (submission.isError) return <Unread unread={submission} />;
  return <ReviewLoaded request={request} submission={submission.data} />;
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
  if (detail.isPending) return <Loading testID="review-loading" />;
  if (detail.isError) return <Unread unread={detail} />;
  const request = detail.data;
  if (canUpdate && "events" in request) return <ReviewPanel request={request} />;
  return (
    <FactsOnly
      request={request}
      icon="lock"
      title="The Hotel team reads the answers"
      text="You see how far the form is, not what the hotel wrote."
      testID="review-summary-only"
    />
  );
}

export interface RequestReviewScreenProps {
  readonly requestId: string;
}

/** Where the hotel is and which form it is: "Udaipur, first form". */
const headerLine = (request: HotelInfoRequestDetail): string =>
  capitalised(
    [requestPlace(request), infoRequestKindLabel(request.kind).toLowerCase()]
      .filter(Boolean)
      .join(", "),
  );

/**
 * Reading a form a hotel sent back (plan §4.6, TW-100, Slice 8b; ARequestTeam's two columns): for a
 * holder of the update key (SA, HT), what to do about it on the ivory card, each value to take or leave once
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
  const request = detail.data;
  return (
    <Screen
      width="wide"
      header={
        <Stack gap={5}>
          <ScreenHeader
            onBack={back}
            backLabel="Hotel forms"
            title={request ? infoRequestHotelName(request) : "Hotel form"}
            subtitle={request ? headerLine(request) : undefined}
            testID="review-header"
          />
          {request ? <ReviewSteps status={request.status} /> : null}
        </Stack>
      }
    >
      <ReviewScreenBody detail={detail} canRead={canRead} canUpdate={canUpdate} />
    </Screen>
  );
}
