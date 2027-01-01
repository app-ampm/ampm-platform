import type { ReactNode } from "react";
import { useRouter } from "expo-router";
import { View } from "react-native";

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

interface TermsProps extends AcceptProps {
  readonly enquiry: HotelEnquiryClientDetailView | undefined;
}

/** "19 to 21 November 2027, for ₹1,03,08,716 with taxes and service", as much of it as has loaded. */
function Terms({ proposal: { clientTotal, lines }, enquiry }: TermsProps) {
  const note = taxNote(lines)?.toLowerCase();
  return (
    <>
      {enquiry ? `${formatDayRange(enquiry.dateFrom, enquiry.dateTo)}, for ` : ""}
      <Text weight="semibold" tone="primary" className="text-md lg:text-lg">
        {formatAmount(clientAmount(clientTotal.minor, clientTotal.currency))}
      </Text>
      {note ? ` ${note}` : ""}
    </>
  );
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
  const back = useBackTo(proposalHref(proposal.id));
  const { accept, isAccepting } = useAccept(proposal);
  return (
    <Columns ratios={[2, 1]} at="md" gap={3} className="pt-1.5">
      <Button size="lg" fullWidth loading={isAccepting} onPress={accept} testID="accept-yes">
        Yes, book it
      </Button>
      <Button variant="secondary" size="lg" fullWidth onPress={back} testID="accept-not-yet">
        Not yet
      </Button>
    </Columns>
  );
}

/** The page's title, and what it is about in a line. */
function Question({ title, line }: { readonly title: string; readonly line?: ReactNode }) {
  return (
    <View className="gap-2 lg:gap-3.5">
      <Text variant="title" className="md:text-6.5xl">
        {title}
      </Text>
      {line ? <Text className="text-md lg:text-lg">{line}</Text> : null}
    </View>
  );
}

const NOT_WAITING = "This proposal isn’t waiting for an answer";

/** Answered, replaced, past its day, on hold, or somebody else's to answer: no yes can be said, so it says why. */
function NothingToAccept({ proposal, stop }: AcceptProps & { readonly stop: WeddingStop | null }) {
  const back = useBackTo(proposalHref(proposal.id));
  return (
    <Stack gap={5} testID="accept-closed">
      <Question
        title={stop?.title ?? NOT_WAITING}
        line={
          stop?.message ??
          (proposal.status === "shared"
            ? "It has expired. Ask us to bring it up to date."
            : "You’ve answered it already, or a newer version took its place.")
        }
      />
      <Button size="lg" onPress={back}>
        Back to the proposal
      </Button>
    </Stack>
  );
}

const AcceptLoading = () => <Skeleton className="h-64 w-full" testID="accept-loading" />;

/** It waits for an answer that their plan no longer lets them give: why, and the way to renew. */
function CannotAccept({ proposal, name }: AcceptProps & { readonly name: string }) {
  const back = useBackTo(proposalHref(proposal.id));
  return (
    <Stack gap={5} testID="accept-closed">
      <Question title="You can’t answer this proposal just now" line={name} />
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
      <Question
        title={`Book ${name === "Your hotel" ? "your hotel" : name}?`}
        line={<Terms proposal={proposal} enquiry={enquiry.data} />}
      />
      <FactList
        labelTone="accent"
        items={acceptRows(enquiry.data?.roomsRequired ?? null, deposit, now, stillNeeded)}
      />
      <AcceptButtons proposal={proposal} />
    </>
  );
}

/**
 * The page before yes (AAccept; CP-10): what saying yes sets going, and the yes itself.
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
