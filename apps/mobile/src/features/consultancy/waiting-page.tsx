import type { ReactNode } from "react";

import { Screen } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";

import { EnquiryAbout } from "./enquiry-about";
import { EnquiryActivity } from "./enquiry-activity";
import { EnquiryAgreement } from "./enquiry-agreement";
import { EnquiryHeader } from "./enquiry-header";
import { EnquiryMessage } from "./enquiry-message";
import type { EnquiryPageProps } from "./enquiry-page.types";
import { EnquiryWithdraw } from "./enquiry-withdraw";
import { ReadOnlyNote } from "./read-only-note";
import { VisitsSection } from "./visits-section";

export interface WaitingPageProps extends EnquiryPageProps {
  /** Where the proposal will be: it is loading, or it could not be. */
  readonly proposal?: ReactNode;
}

/** An enquiry with no proposal yet, or closed before there was one: what was said, and what was asked for. */
export function WaitingPage(props: WaitingPageProps) {
  const { enquiry, onEditNote, isReadOnly, stop, proposal } = props;
  return (
    <Screen width="wide" header={<EnquiryHeader enquiry={enquiry} />}>
      <ReadOnlyNote stop={stop} />
      <PageColumns
        ratio={1}
        main={
          <>
            <EnquiryMessage enquiryId={enquiry.id} events={enquiry.events} />
            <EnquiryAbout enquiry={enquiry} onEditNote={onEditNote} />
            <VisitsSection enquiryId={enquiry.id} isReadOnly={isReadOnly} />
          </>
        }
        side={
          <>
            {proposal}
            <EnquiryAgreement enquiryId={enquiry.id} />
            <EnquiryActivity events={enquiry.events} />
          </>
        }
        foot={isReadOnly ? null : <EnquiryWithdraw enquiry={enquiry} />}
      />
    </Screen>
  );
}
