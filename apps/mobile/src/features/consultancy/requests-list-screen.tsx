import type { ReactNode } from "react";

import { useHotelEnquiries } from "@ampm/api-client";
import type { HotelEnquiryClientView } from "@ampm/core";
import {
  Button,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { usePlanNeeded } from "@/features/hotels/use-plan-needed";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { ASKING_CLOSED } from "./consultancy.format";
import { EnquiryPaperCard, EnquiryRow } from "./enquiry-card";
import { isSettled } from "./enquiry.format";
import { ReadOnlyNote } from "./read-only-note";
import { useIsReadOnly } from "./use-is-read-only";
import { answerFirst } from "../portal/next-step";

type Enquiries = ReturnType<typeof useHotelEnquiries>;

/**
 * On a phone, the way to a new one from the list; a desk has the hotel pages beside it. Left out where
 * the page says what stands in the way (no plan, or one that ended; no connection): the new one would
 * say it again.
 */
function NewEnquiry() {
  const link = usePageLink();
  return (
    <Button
      size="sm"
      icon="plus"
      {...link("/portal/requests/new")}
      accessibilityLabel="New enquiry"
      testID="request-new"
    >
      New
    </Button>
  );
}

/** No enquiry yet: how one starts, and the way to the hotels. */
function NoEnquiries() {
  const link = usePageLink();
  return (
    <EmptyState
      title="You haven’t asked a hotel yet"
      description="Open a hotel you like and ask about your dates. We talk to them for you."
      action={{
        label: "Look at hotels",
        ...link("/hotels"),
        variant: "primary",
      }}
    />
  );
}

function EnquiriesLoading() {
  return (
    <Stack gap={3} testID="requests-loading">
      <Skeleton className="h-20 w-full rounded-xl md:h-40 md:rounded-3xl" />
      <Skeleton className="h-20 w-full rounded-xl md:h-40 md:rounded-3xl" />
      <Skeleton className="h-20 w-full rounded-xl md:h-40 md:rounded-3xl" />
    </Stack>
  );
}

function EnquiryCards({ items }: { readonly items: readonly HotelEnquiryClientView[] }) {
  const { isWide } = useWindowClass();
  const Item = isWide ? EnquiryPaperCard : EnquiryRow;
  return items.map((enquiry) => <Item key={enquiry.id} enquiry={enquiry} />);
}

/** What needs their answer, what else still moves, then what is settled, under a word that says so. */
function EnquiryList({ enquiries }: { readonly enquiries: Enquiries }) {
  const { isWide } = useWindowClass();
  const moving = enquiries.items.filter((enquiry) => !isSettled(enquiry));
  const open = answerFirst(moving, new Date());
  const settled = enquiries.items.filter(isSettled);
  return (
    <Stack gap={isWide ? 4.5 : 2.5}>
      <EnquiryCards items={open} />
      {settled.length > 0 ? (
        <Text weight="bold" tone="muted" accessibilityRole="header" className="pt-2 text-md">
          Settled
        </Text>
      ) : null}
      <EnquiryCards items={settled} />
      <LoadMore
        hasMore={enquiries.hasMore}
        loading={enquiries.isLoadingMore}
        failed={enquiries.loadMoreError}
        onLoadMore={enquiries.loadMore}
        testID="requests-load-more"
      />
    </Stack>
  );
}

function EnquiriesBody({ enquiries }: { readonly enquiries: Enquiries }) {
  const goToSignIn = useGoToSignIn();
  const planNeeded = usePlanNeeded(ASKING_CLOSED);
  if (enquiries.isPending) return <EnquiriesLoading />;
  if (enquiries.isError)
    return (
      <QueryErrorState
        error={enquiries.error}
        onRetry={() => void enquiries.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see your enquiries" }}
        notFound={planNeeded}
      />
    );
  if (enquiries.items.length === 0) return <NoEnquiries />;
  return <EnquiryList enquiries={enquiries} />;
}

/**
 * CP-08 (Portal-Enquiries, and App-Requests' list on a phone): the hotels the client has asked about,
 * each with how far it has come and what to do next. A top-level screen: the app's route supplies the
 * tab bar.
 */
export function RequestsListScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const { isWide } = useWindowClass();
  const enquiries = useHotelEnquiries();
  const isReadOnly = useIsReadOnly();
  // On no wedding in particular: the wedding on hold their access hangs on, where there is one.
  const stop = useWeddingStops()(null);
  const hasNew = !isWide && !enquiries.isError && !isReadOnly;
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={
        <Stack gap={5}>
          <ScreenHeader
            size="display"
            titleClassName="text-3xl md:text-5xl lg:text-5.5xl"
            title="My enquiries"
            subtitle={isWide ? "We chase the hotels. You see where each one stands." : undefined}
            trailing={hasNew ? <NewEnquiry /> : undefined}
          />
        </Stack>
      }
    >
      <ReadOnlyNote stop={stop} />
      <EnquiriesBody enquiries={enquiries} />
    </Screen>
  );
}
