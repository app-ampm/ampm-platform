import { useHotelProposals } from "@ampm/api-client";
import type { HotelEnquiryClientDetailView, HotelProposalClientView } from "@ampm/core";
import { Callout, Columns, SectionError, Skeleton, Stack } from "@ampm/ui";

import { AskAmpmButton } from "@/features/chat/ask-ampm-button";
import { KeepState } from "@/lib/kept-state";
import { useWindowClass } from "@/navigation/use-window-class";

import { EnquiryAbout } from "./enquiry-about";
import { EnquiryActivity } from "./enquiry-activity";
import { EnquiryAgreement } from "./enquiry-agreement";
import { EnquiryDraftActions } from "./enquiry-draft-actions";
import { EnquiryBubble, EnquiryMessageCard } from "./enquiry-message";
import { EnquiryNoteSheet } from "./enquiry-note-sheet";
import { EnquiryPicture } from "./enquiry-picture";
import { EnquiryStanding, EnquiryStandingPaper } from "./enquiry-standing";
import { EnquiryWithdraw } from "./enquiry-withdraw";
import { enquiryLine } from "./enquiry.format";
import { ProposalPaper } from "./proposal-paper";
import { OtherVersions, ProposalChanges } from "./proposal-versions";
import { versionsNewestFirst } from "./proposal.format";
import { ReadOnlyNote } from "./read-only-note";
import { MilestonesSection, VisitsSection } from "./request-progress";
import { useEnquiryHotel } from "./use-enquiry-hotel";
import { useEnquiryNote } from "./use-enquiry-note";
import { useIsReadOnly } from "./use-is-read-only";

interface DetailProps {
  readonly enquiry: HotelEnquiryClientDetailView;
}

type Proposals = ReturnType<typeof useHotelProposals>;

interface RecordsProps extends DetailProps {
  /** Left out while it can only be read. */
  readonly onEditNote: (() => void) | undefined;
  /** It can be read, not changed: the plan it came with has ended. */
  readonly isReadOnly: boolean;
}

interface PageProps extends RecordsProps {
  readonly proposals: Proposals;
  readonly versions: readonly HotelProposalClientView[];
}

function ProposalOrState({ proposals, versions, enquiry, isReadOnly }: PageProps) {
  const { isWide } = useWindowClass();
  const [proposal] = versions;
  // A phone says where it stands above everything else.
  const standing = isWide ? <EnquiryStandingPaper enquiry={enquiry} /> : null;
  if (proposals.isPending)
    return <Skeleton className="h-64 w-full rounded-xl md:rounded-3xl" testID="proposal-loading" />;
  if (proposals.isError)
    return (
      <>
        <SectionError
          title="We couldn’t load the proposal"
          error={proposals.error}
          onRetry={() => void proposals.refetch()}
        />
        {standing}
      </>
    );
  if (proposal)
    return <ProposalPaper key={proposal.id} proposal={proposal} isReadOnly={isReadOnly} />;
  return standing;
}

/** What is told, read and followed, in one order at every width. */
function Records({ enquiry, onEditNote, isReadOnly }: RecordsProps) {
  return (
    <>
      <VisitsSection enquiryId={enquiry.id} isReadOnly={isReadOnly} />
      <MilestonesSection enquiryId={enquiry.id} />
      <EnquiryAbout enquiry={enquiry} onEditNote={onEditNote} />
      <EnquiryActivity events={enquiry.events} />
    </>
  );
}

function Changes({ versions }: Pick<PageProps, "versions">) {
  const [proposal] = versions;
  return proposal ? <ProposalChanges proposal={proposal} versions={versions} /> : null;
}

function Earlier({ versions }: Pick<PageProps, "versions">) {
  const [proposal] = versions;
  return proposal ? <OtherVersions proposal={proposal} versions={versions} /> : null;
}

/** App-Enquiry: one column, the proposal and the answer to it right under where it stands. */
function PhonePage(props: PageProps) {
  const { enquiry, versions, isReadOnly } = props;
  return (
    <Stack gap={4}>
      <EnquiryStanding enquiry={enquiry} />
      <ReadOnlyNote />
      <EnquiryBubble events={enquiry.events} />
      <ProposalOrState {...props} />
      <Changes versions={versions} />
      <EnquiryAgreement enquiryId={enquiry.id} />
      <Records {...props} />
      <Earlier versions={versions} />
      <AskAmpmButton about={{ enquiryId: enquiry.id }} label="Ask AMPM something" />
      {isReadOnly ? null : <EnquiryWithdraw enquiry={enquiry} />}
    </Stack>
  );
}

/** Portal-Enquiry: the hotel and what is known at the left, the proposal and the answer at the right. */
function DeskPage(props: PageProps) {
  const { enquiry, versions, isReadOnly } = props;
  const hotel = useEnquiryHotel(enquiry.hotelId);
  return (
    <Columns ratios={[1.2, 1]} gap={5.5} align="start">
      <Stack gap={5}>
        <EnquiryPicture {...hotel} line={enquiryLine(enquiry, new Date())} />
        <EnquiryMessageCard enquiryId={enquiry.id} events={enquiry.events} />
        <Changes versions={versions} />
        <Records {...props} />
      </Stack>
      <Stack gap={5}>
        <ReadOnlyNote />
        <ProposalOrState {...props} />
        <EnquiryAgreement enquiryId={enquiry.id} />
        <Earlier versions={versions} />
        {isReadOnly ? null : <EnquiryWithdraw enquiry={enquiry} />}
      </Stack>
    </Columns>
  );
}

/** A draft has not reached AMPM: only what it says so far, and finishing or discarding it. */
function DraftPage({ enquiry, onEditNote, isReadOnly }: RecordsProps) {
  return (
    <Stack gap={4}>
      <ReadOnlyNote />
      {isReadOnly ? (
        <Callout kind="info" title="This enquiry isn’t sent yet">
          We haven’t seen it.
        </Callout>
      ) : (
        <EnquiryDraftActions enquiry={enquiry} />
      )}
      <EnquiryAbout enquiry={enquiry} onEditNote={onEditNote} />
    </Stack>
  );
}

function SentPage(props: RecordsProps) {
  const { isWide } = useWindowClass();
  const proposals = useHotelProposals(props.enquiry.id);
  const versions = versionsNewestFirst(proposals.data?.items ?? []);
  const Page = isWide ? DeskPage : PhonePage;
  return <Page {...props} proposals={proposals} versions={versions} />;
}

/** One enquiry and everything that hangs off it, once it has loaded. */
export function EnquiryDetail({ enquiry }: DetailProps) {
  const note = useEnquiryNote(enquiry);
  const isReadOnly = useIsReadOnly();
  const Page = enquiry.status === "draft" ? DraftPage : SentPage;
  return (
    <KeepState>
      <Page
        enquiry={enquiry}
        onEditNote={isReadOnly ? undefined : note.open}
        isReadOnly={isReadOnly}
      />
      <EnquiryNoteSheet enquiry={enquiry} note={note} />
    </KeepState>
  );
}
