import { View } from "react-native";

import type { ClientRequest } from "@ampm/core";
import {
  EmptyState,
  ListItem,
  LoadMore,
  QueryErrorState,
  Section,
  SectionError,
  Skeleton,
  Stack,
  Text,
  useLayoutAt,
  type EmptyStateProps,
} from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { WaitingWords } from "@/components/waiting-words";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import {
  askedLine,
  isWaitingForThem,
  requestHref,
  requestLine,
  rowStanding,
  settledLine,
} from "./requests.format";
import type { Asked, Requests } from "./use-asked";

interface RowProps {
  readonly request: ClientRequest;
  /** The family has more than one wedding, so each says which it is for. */
  readonly hasMany: boolean;
  readonly isSettled: boolean;
}

/** Where it stands, and when it was asked, or settled: at a row's end, or under its words where a row is narrow. */
function Standing({
  request,
  isSettled,
  isUnder = false,
}: Omit<RowProps, "hasMany"> & { readonly isUnder?: boolean }) {
  const readerId = useReaderId();
  const now = new Date();
  const words = rowStanding(request);
  return (
    <View
      className={
        isUnder ? "flex-row flex-wrap items-baseline gap-x-3 gap-y-0.5" : "items-end gap-0.5"
      }
    >
      {isWaitingForThem(request) ? (
        <WaitingWords>{words}</WaitingWords>
      ) : (
        <Text tone="primary" className="text-sm">
          {words}
        </Text>
      )}
      <Text tone="muted" className="text-xs">
        {isSettled ? settledLine(request, now) : askedLine(request, readerId, now)}
      </Text>
    </View>
  );
}

function RequestRow({ request, hasMany, isSettled }: RowProps) {
  const link = usePageLink();
  const isWide = useLayoutAt("md");
  const line = requestLine(request);
  const standing = <Standing request={request} isSettled={isSettled} isUnder={!isWide} />;
  return (
    <ListItem
      tone="plain"
      title={request.title}
      // Its name is the family's own first words, and a phone has room for them once nothing stands beside them.
      titleLines={3}
      subtitle={hasMany ? `${request.wedding.name}. ${line}` : line}
      trailing={isWide ? standing : undefined}
      footer={isWide ? undefined : standing}
      showChevron
      {...link(requestHref(request.id))}
      testID={`request-${request.id}`}
    />
  );
}

interface RowsProps {
  readonly requests: Requests;
  readonly hasMany: boolean;
  readonly isSettled?: boolean;
  readonly testID: string;
}

function RequestRows({ requests, hasMany, isSettled = false, testID }: RowsProps) {
  return (
    <>
      <RowList>
        {requests.items.map((request) => (
          <RequestRow key={request.id} {...{ request, hasMany, isSettled }} />
        ))}
      </RowList>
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

const Open = ({ open, hasMany }: Pick<Asked, "open"> & Pick<RowsProps, "hasMany">) => (
  <Section title="Open" testID="requests-open">
    {open.items.length === 0 ? (
      <Text tone="muted">Nothing is waiting. What you asked before is settled.</Text>
    ) : (
      <RequestRows requests={open} hasMany={hasMany} testID="requests-more-open" />
    )}
  </Section>
);

/** What is settled, which is there to look back at: failing to load it takes nothing else away. */
function Settled({ settled, hasMany }: Pick<Asked, "settled"> & Pick<RowsProps, "hasMany">) {
  if (settled.isPending) return <Skeleton className="h-32 w-full rounded-md" />;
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
    <Section title="Settled" testID="requests-settled">
      <RequestRows requests={settled} hasMany={hasMany} isSettled testID="requests-more-settled" />
    </Section>
  );
}

const RequestsLoading = () => (
  <Stack
    gap={9}
    testID="requests-loading"
    accessible
    accessibilityRole="progressbar"
    accessibilityLabel="Loading your requests"
  >
    <Skeleton className="h-52 w-full rounded-md" />
    <Skeleton className="h-32 w-full rounded-md" />
  </Stack>
);

export interface RequestListProps {
  readonly asked: Asked;
  readonly hasMany: boolean;
  /** The way to the first one, where the form is not beside the list. */
  readonly ask?: EmptyStateProps["action"] | undefined;
}

/**
 * What the family has asked AMPM (CP-36, ARequests): what is open, the ones that wait for them first, then what is
 * settled, a ruled row each.
 *
 *   <RequestList asked={useAsked()} hasMany={weddings.length > 1} ask={{ label: "Ask for something", onPress }} />
 */
export function RequestList({ asked, hasMany, ask }: RequestListProps) {
  const goToSignIn = useGoToSignIn();
  const { open, settled, isNone } = asked;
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
  if (isNone)
    return (
      <EmptyState
        title="Nothing asked yet"
        description="More shade at the haldi, a copy of an invoice, a question about the hotel: ask here, and see where it stands."
        action={ask}
        testID="requests-empty"
      />
    );
  return (
    <>
      <Open open={open} hasMany={hasMany} />
      <Settled settled={settled} hasMany={hasMany} />
    </>
  );
}
