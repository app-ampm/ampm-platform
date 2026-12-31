import { useHotelProposals } from "@ampm/api-client";
import type { HotelEnquiryClientDetailView } from "@ampm/core";
import { Screen, SectionError, Skeleton, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { KeepState } from "@/lib/kept-state";

import { BookedPage } from "./booked-page";
import { BookingPage } from "./booking-page";
import { EnquiryAbout } from "./enquiry-about";
import { EnquiryDraftActions } from "./enquiry-draft-actions";
import { EnquiryHeader } from "./enquiry-header";
import { EnquiryNoteSheet } from "./enquiry-note-sheet";
import type { EnquiryPageProps } from "./enquiry-page.types";
import { ProposalPage } from "./proposal-page";
import { versionsNewestFirst } from "./proposal.format";
import { ReadOnlyNote } from "./read-only-note";
import { useEnquiryNote } from "./use-enquiry-note";
import { useIsReadOnly } from "./use-is-read-only";
import { WaitingPage } from "./waiting-page";

/** A draft has not reached AMPM: only what it says so far, and finishing or discarding it. */
function DraftPage({ enquiry, onEditNote, isReadOnly, stop }: EnquiryPageProps) {
  return (
    <Screen width="wide" header={<EnquiryHeader enquiry={enquiry} />}>
      <ReadOnlyNote stop={stop} />
      <PageColumns
        isSideFirst
        main={<EnquiryAbout enquiry={enquiry} onEditNote={onEditNote} />}
        side={
          isReadOnly ? (
            <Panel title="This enquiry isn’t sent yet">
              <Text className="text-md">We haven’t seen it.</Text>
            </Panel>
          ) : (
            <EnquiryDraftActions enquiry={enquiry} />
          )
        }
      />
    </Screen>
  );
}

/** One that is being asked, or was: the newest proposal and the answer to it, or that there is none yet. */
function AskedPage(props: EnquiryPageProps) {
  const { enquiry } = props;
  const proposals = useHotelProposals(enquiry.id);
  const versions = versionsNewestFirst(proposals.data?.items ?? []);
  const [proposal] = versions;
  if (proposal)
    return (
      <ProposalPage
        key={proposal.id}
        header={<EnquiryHeader enquiry={enquiry} />}
        proposal={proposal}
        versions={versions}
        {...props}
      />
    );
  if (proposals.isPending)
    return (
      <WaitingPage
        {...props}
        proposal={<Skeleton className="h-96 w-full" testID="proposal-loading" />}
      />
    );
  if (proposals.isError)
    return (
      <WaitingPage
        {...props}
        proposal={
          <SectionError
            title="We couldn’t load the proposal"
            error={proposals.error}
            onRetry={() => void proposals.refetch()}
          />
        }
      />
    );
  return <WaitingPage {...props} />;
}

/** The page for the stage an enquiry is at. */
function pageFor({ status, outcome, proposalAnswer }: HotelEnquiryClientDetailView) {
  if (status === "draft") return DraftPage;
  if (status === "confirmed" || outcome === "booked") return BookedPage;
  if (status === "client_decision" && proposalAnswer === "accepted") return BookingPage;
  return AskedPage;
}

/** One enquiry and everything that hangs off it, once it has loaded. */
export function EnquiryDetail({ enquiry }: { readonly enquiry: HotelEnquiryClientDetailView }) {
  const note = useEnquiryNote(enquiry);
  const stop = useWeddingStops()(enquiry.projectId);
  const isReadOnly = useIsReadOnly() || stop !== null;
  const Page = pageFor(enquiry);
  return (
    <KeepState>
      <Page
        enquiry={enquiry}
        onEditNote={isReadOnly ? undefined : note.open}
        isReadOnly={isReadOnly}
        stop={stop}
      />
      <EnquiryNoteSheet enquiry={enquiry} note={note} />
    </KeepState>
  );
}
