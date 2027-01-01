import Link from "next/link";

import { cn, linkLabelStyles, linkStyles, textStyles } from "@ampm/ui/styles";

import { HOTEL_FORM_COPY } from "./hotel-form-copy";
import { sectionPath } from "./hotel-form-routes";
import { OVERVIEW_COPY } from "./overview-copy";
import { QuietPanel } from "./quiet-panel";

/* The quiet panels beside HF-04's sections (AHotelForm): AMPM's note, files first, and who sees the form. */

const BODY = textStyles({ variant: "bodySmall", tone: "body" });

/** AMPM's note for the hotel, as staff wrote it on the request. */
export function StaffNote({ note }: { readonly note: string }) {
  return (
    <QuietPanel
      id="hf-staff-note"
      icon="message-circle"
      heading={HOTEL_FORM_COPY.signedIn.noteHeading}
    >
      <p className={cn(BODY, "whitespace-pre-line break-words")}>{note}</p>
    </QuietPanel>
  );
}

/** "Short on time?": the fact sheet section first, where the fact sheet, floor plans and photos are sent. */
export function QuickStart() {
  const copy = OVERVIEW_COPY.quickStart;
  return (
    <QuietPanel id="hf-quick-start" icon="chevron-down" heading={copy.heading}>
      <p className={BODY}>{copy.body}</p>
      <Link
        href={sectionPath("fact_sheet_media")}
        className={cn(
          linkStyles({ variant: "standalone" }),
          linkLabelStyles({ variant: "standalone", tone: "primary" }),
          "text-sm",
        )}
      >
        {copy.link}
      </Link>
    </QuietPanel>
  );
}

/** "Who sees this?": who checks the answers, who can read them, and with whom the link may be shared. */
export function WhoSees() {
  const copy = OVERVIEW_COPY.whoSees;
  return (
    <QuietPanel id="hf-who-sees" icon="lock" heading={copy.heading}>
      <p className={BODY}>{copy.body}</p>
    </QuietPanel>
  );
}
