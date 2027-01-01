import type { ReactNode } from "react";
import { View } from "react-native";

import { useHotelEnquiries } from "@ampm/api-client";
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
import { EnquiryCard } from "./enquiry-card";
import { isSettled } from "./enquiry.format";
import { ReadOnlyNote } from "./read-only-note";
import { useIsReadOnly } from "./use-is-read-only";
import { answerFirst } from "../portal/next-step";
import { useEnquiryStatus } from "../portal/use-enquiry-status";

type Enquiries = ReturnType<typeof useHotelEnquiries>;

/**
 * The way to a new one: beside the title at a desk, at the list's foot on a phone (AEnquiries). Left out where the
 * page says what stands in the way (no plan, or one that ended; no connection): the new one would say it again.
 */
function AskAnother({ isWide }: { readonly isWide: boolean }) {
  const link = usePageLink();
  return (
    <Button
      variant="secondary"
      fullWidth={!isWide}
      {...link("/portal/requests/new")}
      testID="request-new"
    >
      Ask another hotel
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
    <Stack gap={5} testID="requests-loading">
      <Skeleton className="h-96 w-full md:h-72" />
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-48 w-full" />
    </Stack>
  );
}

/** What needs their answer, what else still moves, then what is settled, under a word that says so. */
function EnquiryList({ enquiries }: { readonly enquiries: Enquiries }) {
  const { isDue } = useEnquiryStatus();
  const now = new Date();
  const open = answerFirst(
    enquiries.items.filter((enquiry) => !isSettled(enquiry)),
    now,
  );
  const settled = enquiries.items.filter(isSettled);
  // One ivory card a page: the one whose answer is wanted first.
  const lead = open.find((enquiry) => isDue(enquiry, now));
  return (
    <View className="gap-3.5 md:gap-5">
      {open.map((enquiry) => (
        <EnquiryCard key={enquiry.id} enquiry={enquiry} isLead={enquiry === lead} />
      ))}
      {settled.length > 0 ? (
        <Text variant="heading" className="pt-4.5 md:pt-7 lg:text-4xl">
          Settled
        </Text>
      ) : null}
      {settled.map((enquiry) => (
        <EnquiryCard key={enquiry.id} enquiry={enquiry} />
      ))}
      <LoadMore
        hasMore={enquiries.hasMore}
        loading={enquiries.isLoadingMore}
        failed={enquiries.loadMoreError}
        onLoadMore={enquiries.loadMore}
        testID="requests-load-more"
      />
    </View>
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
 * CP-08 (AEnquiries): the hotels the client has asked about, each with how far it has come and what to do next. A
 * top-level screen: the app's route supplies the tab bar.
 */
export function RequestsListScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const { isWide } = useWindowClass();
  const enquiries = useHotelEnquiries();
  const isReadOnly = useIsReadOnly();
  // On no wedding in particular: the wedding on hold their access hangs on, where there is one.
  const stop = useWeddingStops()(null);
  const canAsk = !enquiries.isError && !isReadOnly;
  // With none yet, the page's own button is the way to the hotels.
  const hasSome = enquiries.isPending || enquiries.items.length > 0;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          size="hero"
          title="My enquiries"
          subtitle="We speak to the hotels. You see where each one stands."
          actions={canAsk && isWide && hasSome ? <AskAnother isWide /> : undefined}
        />
      }
    >
      <ReadOnlyNote stop={stop} />
      <EnquiriesBody enquiries={enquiries} />
      {canAsk && !isWide && hasSome ? <AskAnother isWide={false} /> : null}
    </Screen>
  );
}
