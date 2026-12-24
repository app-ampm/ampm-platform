import { useClientRequestCounts, useClientRequests } from "@ampm/api-client";
import type { ClientRequest } from "@ampm/core";
import {
  EmptyState,
  ListItem,
  LoadMore,
  QueryErrorState,
  SectionError,
  Skeleton,
  Stack,
  StatusChip,
  Text,
  type EmptyStateProps,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { RequestPicture } from "./request-picture";
import { requestChip, requestHref, requestLine, shortAskedLine } from "./requests.format";

type Requests = ReturnType<typeof useClientRequests>;

interface RowProps {
  readonly request: ClientRequest;
  /** The family has more than one wedding, so each says which it is for. */
  readonly hasMany: boolean;
  readonly isFirst: boolean;
}

/** A phone's card: what they asked, where it stands, and when (App-Requests). */
function RequestCard({ request, hasMany }: RowProps) {
  const link = usePageLink();
  const when = shortAskedLine(request, useReaderId(), new Date());
  return (
    <ListItem
      tone="night"
      title={request.title}
      titleLines={2}
      leading={<RequestPicture request={request} className="h-14.5 w-14.5 rounded" />}
      footer={
        <>
          <StatusChip {...requestChip(request)} />
          <Text tone="muted" className="self-center text-md">
            {hasMany ? `${when}, ${request.wedding.name}` : when}
          </Text>
        </>
      }
      {...link(requestHref(request.id))}
      testID={`request-${request.id}`}
    />
  );
}

/** A desk's line on the paper card (Portal-Requests). */
function RequestRow({ request, hasMany, isFirst }: RowProps) {
  const link = usePageLink();
  const line = requestLine(request, useReaderId(), new Date());
  return (
    <ListItem
      tone="plain"
      title={request.title}
      titleLines={2}
      subtitle={hasMany ? `${request.wedding.name}. ${line}` : line}
      leading={<RequestPicture request={request} className="h-14 w-16 rounded" />}
      trailing={<StatusChip {...requestChip(request)} />}
      {...link(requestHref(request.id))}
      className={isFirst ? "border-t-0" : undefined}
      testID={`request-${request.id}`}
    />
  );
}

interface PagesProps {
  readonly requests: Requests;
  readonly hasMany: boolean;
  /** Nothing stands over them on the card. */
  readonly isFirst?: boolean | undefined;
  readonly testID: string;
}

function Pages({ requests, hasMany, isFirst = false, testID }: PagesProps) {
  const { isDesktop } = useWindowClass();
  const Item = isDesktop ? RequestRow : RequestCard;
  return (
    <>
      {requests.items.map((request, index) => (
        <Item key={request.id} {...{ request, hasMany }} isFirst={isFirst && index === 0} />
      ))}
      <LoadMore
        hasMore={requests.hasMore}
        loading={requests.isLoadingMore}
        failed={requests.loadMoreError}
        onLoadMore={requests.loadMore}
        testID={testID}
      />
    </>
  );
}

/** What is settled, which is there to look back at: failing to load it takes nothing else away. */
function Settled({ settled, hasMany }: { readonly settled: Requests; readonly hasMany: boolean }) {
  const { isDesktop } = useWindowClass();
  if (settled.isPending) return <Skeleton className="h-24 w-full rounded-xl" />;
  if (settled.isError) {
    return (
      <SectionError
        title="What is settled"
        error={settled.error}
        onRetry={() => void settled.refetch()}
      />
    );
  }
  if (settled.items.length === 0) return null;
  return (
    <>
      <Text
        weight="bold"
        tone="muted"
        accessibilityRole="header"
        className={isDesktop ? "pt-4 text-md" : "pt-1.5"}
      >
        Settled
      </Text>
      <Pages requests={settled} hasMany={hasMany} testID="requests-more-settled" />
    </>
  );
}

function RequestsLoading() {
  return (
    <Stack gap={3} testID="requests-loading" accessible accessibilityLabel="Loading your requests">
      {["first", "second", "third"].map((key) => (
        <Skeleton key={key} className="h-24 w-full rounded-xl" />
      ))}
    </Stack>
  );
}

/** "2 open", over a desk's card. */
function OpenCount() {
  const open = useClientRequestCounts().data?.open ?? 0;
  if (open === 0) return null;
  return (
    <Text weight="bold" tone="muted" className="tabular-nums" testID="requests-open">
      {`${open} open`}
    </Text>
  );
}

const isEmpty = ({ items, isPending, isError }: Requests): boolean =>
  !isPending && !isError && items.length === 0;

/** What to ask for, before they have. */
const NothingAsked = ({ ask }: Pick<RequestListProps, "ask">) => (
  <EmptyState
    title="Nothing asked yet"
    description="More shade at the haldi, a copy of an invoice, a question about the hotel: ask here, and see where it stands."
    action={ask}
    testID="requests-empty"
  />
);

export interface RequestListProps {
  readonly hasMany: boolean;
  /** The way to the first one, where the form is not beside the list. */
  readonly ask?: EmptyStateProps["action"] | undefined;
}

/**
 * What the family has asked AMPM (CP-36): what is open, the ones that wait for them first, then what is settled.
 * Cards on a phone, lines on one paper card at a desk.
 *
 *   <RequestList hasMany={weddings.length > 1} ask={{ label: "Ask for something", onPress }} />
 */
export function RequestList({ hasMany, ask }: RequestListProps) {
  const { isDesktop } = useWindowClass();
  const goToSignIn = useGoToSignIn();
  const open = useClientRequests({ state: "open" });
  const settled = useClientRequests({ state: "settled" });
  if (open.isPending) return <RequestsLoading />;
  if (open.isError) {
    return (
      <QueryErrorState
        error={open.error}
        onRetry={() => void open.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see your requests" }}
        notFound={{ title: "Requests open with your wedding" }}
      />
    );
  }
  if (isEmpty(open) && isEmpty(settled)) return <NothingAsked ask={ask} />;
  const pages = (
    <>
      {open.items.length === 0 ? (
        <Text tone="muted">Nothing is waiting. What you asked before is settled.</Text>
      ) : null}
      <Pages requests={open} hasMany={hasMany} isFirst testID="requests-more-open" />
      <Settled settled={settled} hasMany={hasMany} />
    </>
  );
  if (!isDesktop) return <Stack gap={2.5}>{pages}</Stack>;
  return (
    <Panel title="What you’ve asked" trailing={<OpenCount />} testID="requests-asked">
      <Stack>{pages}</Stack>
    </Panel>
  );
}
