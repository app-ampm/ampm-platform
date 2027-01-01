import type { ReactNode } from "react";

import { PageColumns } from "@/components/page-columns";

import { EnquiryAbout } from "./enquiry-about";
import { EnquiryActivity } from "./enquiry-activity";
import { EnquiryAgreement } from "./enquiry-agreement";
import { EnquiryMessage } from "./enquiry-message";
import type { EnquiryPageProps } from "./enquiry-page.types";
import { EnquiryWithdraw } from "./enquiry-withdraw";
import { ReadOnlyNote } from "./read-only-note";
import { VisitsSection } from "./visits-section";

export interface WaitingPartsProps extends EnquiryPageProps {
  /** What stands where a proposal would be: that it could not be loaded. */
  readonly proposal?: ReactNode;
}

/** What stands under the title while there is no proposal yet, or never was one: what was said, and what was asked for. */
export function WaitingParts(props: WaitingPartsProps) {
  const { enquiry, onEditNote, isReadOnly, stop, proposal } = props;
  return (
    <>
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
    </>
  );
}
