import { useRouter } from "expo-router";

import { useBookingMilestones, useHotelEnquiry, useHotelProposal } from "@ampm/api-client";
import {
  clientAmount,
  formatAmount,
  formatDayRange,
  type HotelEnquiryClientDetailView,
  type HotelProposalClientView,
} from "@ampm/core";
import {
  Button,
  Columns,
  FactList,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
  useToast,
} from "@ampm/ui";

import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import type { WeddingStop } from "@/features/own-weddings/wedding-stop";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { useMoveOn } from "@/navigation/use-move-on";
import { useWindowClass } from "@/navigation/use-window-class";

import { ProposalAcceptFrame } from "./proposal-accept-frame";
import { acceptRows, depositDue, taxNote } from "./proposal-page.format";
import { isExpiredForDecision } from "./proposal.format";
import { ReadOnlyNote } from "./read-only-note";
import { enquiryHotelName } from "./use-enquiry-hotel";
import { useIsReadOnly } from "./use-is-read-only";
import { useProposalAnswering } from "./use-proposal-answering";
import { useProposalDecision } from "./use-proposal-decision";

interface AcceptProps {
  readonly proposal: HotelProposalClientView;
}

const proposalHref = (id: string) =>
  ({ pathname: "/portal/proposals/[id]", params: { id } }) as const;

/** "12 to 14 Feb 2027, for ₹70,50,000 before taxes", as much of it as has loaded. */
function termsLine(
  { clientTotal, lines }: HotelProposalClientView,
  enquiry: HotelEnquiryClientDetailView | undefined,
): string {
  const total = formatAmount(clientAmount(clientTotal.minor, clientTotal.currency));
  const price = [total, taxNote(lines)?.toLowerCase()].filter(Boolean).join(" ");
  return enquiry ? `${formatDayRange(enquiry.dateFrom, enquiry.dateTo)}, for ${price}` : price;
}

/** Records the yes, says so, and opens the enquiry it books. */
function useAccept(proposal: HotelProposalClientView) {
  const router = useRouter();
  const moveOn = useMoveOn();
  const toast = useToast();
  const { pending, decide } = useProposalDecision(proposal);
  const { stillNeeded } = useProposalAnswering(proposal);
  const accept = (): void =>
    decide({ decision: "accepted" }, ({ status }) => {
      const next =
        status === "accepted"
          ? "We’re booking it"
          : `We’re waiting for ${stillNeeded ?? "the others"}`;
      toast.show({ title: `You said yes. ${next}.`, tone: "success" });
      const enquiry = {
        pathname: "/portal/requests/[id]",
        params: { id: proposal.enquiryId },
      } as const;
      moveOn(() => router.dismissTo(enquiry));
    });
  return { accept, isAccepting: pending === "accepted" };
}

/** "Yes, book it", which records the yes and opens the enquiry; and "Not yet", back to the proposal. */
function AcceptButtons({ proposal }: AcceptProps) {
  const { isWide } = useWindowClass();
  const back = useBackTo(proposalHref(proposal.id));
  const { accept, isAccepting } = useAccept(proposal);
  const yes = (
    <Button size="lg" fullWidth loading={isAccepting} onPress={accept} testID="accept-yes">
      Yes, book it
    </Button>
  );
  const notYet = (
    <Button
      variant="secondary"
      size={isWide ? "lg" : "md"}
      fullWidth
      onPress={back}
      testID="accept-not-yet"
    >
      Not yet
    </Button>
  );
  if (isWide)
    return (
      <Columns ratios={[2, 1]} at="md" gap={3} className="pt-2">
        {yes}
        {notYet}
      </Columns>
    );
  return (
    <Stack gap={2.5} className="pt-1.5">
      {yes}
      {notYet}
    </Stack>
  );
}

const NOT_WAITING = "This proposal isn’t waiting for an answer";

/** Answered, replaced, past its day, on hold, or somebody else's to answer: no yes can be said, so it says why. */
function NothingToAccept({ proposal, stop }: AcceptProps & { readonly stop: WeddingStop | null }) {
  const back = useBackTo(proposalHref(proposal.id));
  return (
    <Stack gap={4} testID="accept-closed">
      <Text variant="title" accessibilityRole="header">
        {stop?.title ?? NOT_WAITING}
      </Text>
      <Text tone="muted">
        {stop?.message ??
          (proposal.status === "shared"
            ? "It has expired. Ask us to bring it up to date."
            : "You’ve answered it already, or a newer version took its place.")}
      </Text>
      <Button onPress={back}>Back to the proposal</Button>
    </Stack>
  );
}

const AcceptLoading = () => <Skeleton className="h-64 w-full" testID="accept-loading" />;

/** It waits for an answer that their plan no longer lets them give: why, and the way to renew. */
function CannotAccept({ proposal, name }: AcceptProps & { readonly name: string }) {
  const back = useBackTo(proposalHref(proposal.id));
  return (
    <Stack gap={4} testID="accept-closed">
      <Text variant="title" accessibilityRole="header">
        You can’t answer this proposal just now
      </Text>
      <Text weight="semibold" tone="muted" className="md:text-lg">
        {name}
      </Text>
      <ReadOnlyNote stop={null} />
      <Button variant="secondary" onPress={back}>
        Back to the proposal
      </Button>
    </Stack>
  );
}

function AcceptQuestion({ proposal }: AcceptProps) {
  const enquiry = useHotelEnquiry(proposal.enquiryId);
  const milestones = useBookingMilestones(proposal.enquiryId);
  const name = enquiryHotelName(enquiry.data);
  const isReadOnly = useIsReadOnly();
  const { approval, turn, stillNeeded } = useProposalAnswering(proposal);
  const stop = useWeddingStops()(enquiry.data?.projectId) ?? turn;
  const now = new Date();
  if (stop || proposal.status !== "shared" || isExpiredForDecision(proposal, now))
    return <NothingToAccept proposal={proposal} stop={stop} />;
  if (isReadOnly) return <CannotAccept proposal={proposal} name={name} />;
  if (approval === undefined) return <AcceptLoading />;
  const deposit = depositDue(milestones.data?.items ?? []);
  return (
    <>
      <Text variant="title" accessibilityRole="header" className="text-4xl lg:text-5xl">
        {`Book ${name === "Your hotel" ? "your hotel" : name}?`}
      </Text>
      <Text weight="semibold" tone="muted" className="md:text-lg">
        {termsLine(proposal, enquiry.data)}
      </Text>
      <FactList
        items={acceptRows(enquiry.data?.roomsRequired ?? null, deposit, now, stillNeeded)}
      />
      <AcceptButtons proposal={proposal} />
    </>
  );
}

/**
 * The page before yes (App-Accept, Portal-Accept; CP-10): what saying yes sets going, and the yes itself.
 * A yes cannot be undone in the app, so it has a page of its own (D-250).
 */
export function ProposalAcceptScreen({ proposalId }: { readonly proposalId: string }) {
  const proposal = useHotelProposal(proposalId);
  const goToSignIn = useGoToSignIn();
  const back = useBackTo(proposalHref(proposalId));
  if (proposal.isError)
    return (
      <Screen width="content" header={<ScreenHeader title="Your proposal" onBack={back} />}>
        <QueryErrorState
          error={proposal.error}
          onRetry={() => void proposal.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to answer this proposal" }}
          notFound={{ title: "We can’t find this proposal" }}
        />
      </Screen>
    );
  return (
    <ProposalAcceptFrame hotelId={proposal.data?.hotelId ?? ""} onBack={back}>
      {proposal.data ? <AcceptQuestion proposal={proposal.data} /> : <AcceptLoading />}
    </ProposalAcceptFrame>
  );
}
