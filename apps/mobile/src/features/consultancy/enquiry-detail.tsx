import { useHotelProposals } from "@ampm/api-client";
import type { HotelEnquiryClientDetailView } from "@ampm/core";
import { Screen, SectionError, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { KeepState } from "@/lib/kept-state";

import { BookedPage } from "./booked-page";
import { BookingPage } from "./booking-page";
import { EnquiryAbout } from "./enquiry-about";
import { EnquiryDetailLoading } from "./enquiry-detail-loading";
import { EnquiryDraftActions } from "./enquiry-draft-actions";
import { EnquiryHeader } from "./enquiry-header";
import { EnquiryNoteSheet } from "./enquiry-note-sheet";
import type { EnquiryPageProps } from "./enquiry-page.types";
import { ProposalParts, useProposalFoot } from "./proposal-page";
import { versionsNewestFirst } from "./proposal.format";
import { ReadOnlyNote } from "./read-only-note";
import { useEnquiryNote } from "./use-enquiry-note";
import { useIsReadOnly } from "./use-is-read-only";
import { WaitingParts } from "./waiting-parts";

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

/** What stands under the title of one that is being asked, once it is known whether AMPM has made a proposal. */
function AskedParts({
  proposals,
  ...props
}: EnquiryPageProps & { readonly proposals: ReturnType<typeof useHotelProposals> }) {
  const versions = versionsNewestFirst(proposals.data?.items ?? []);
  const [proposal] = versions;
  if (proposal)
    return <ProposalParts key={proposal.id} proposal={proposal} versions={versions} {...props} />;
  // The two pages have their parts in other places, so neither is shown before it is known which one it is:
  // a sheet opened on the first would close by itself when the second took its place.
  if (proposals.isPending) return <EnquiryDetailLoading />;
  return (
    <WaitingParts
      {...props}
      proposal={
        proposals.isError ? (
          <SectionError
            title="We couldn’t load the proposal"
            error={proposals.error}
            onRetry={() => void proposals.refetch()}
          />
        ) : null
      }
    />
  );
}

/**
 * One that is being asked, or was: the newest proposal and the answer to it, or that there is none yet. The page's
 * frame is one and the same, so a proposal that arrives moves neither the title nor the reader's place.
 */
function AskedPage(props: EnquiryPageProps) {
  const { enquiry, isReadOnly } = props;
  const proposals = useHotelProposals(enquiry.id);
  const [proposal] = versionsNewestFirst(proposals.data?.items ?? []);
  const foot = useProposalFoot(proposal, isReadOnly);
  return (
    <Screen width="wide" header={<EnquiryHeader enquiry={enquiry} />} footer={foot}>
      <AskedParts {...props} proposals={proposals} />
    </Screen>
  );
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
