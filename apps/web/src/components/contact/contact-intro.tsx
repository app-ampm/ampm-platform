import { cn, textStyles } from "@ampm/ui/styles";

import { SectionHeading } from "@/components/site";

import { ContactChannelList } from "./contact-channel-list";
import type { ReachableChannel } from "./contact-channels";
import { CONTACT_HEADING_ID } from "./contact-ids";

export interface ContactIntroProps {
  /** The page's heading. */
  readonly title: string;
  readonly lead: string;
  /** The quiet line under the channels: who opens accounts. */
  readonly note: string;
  readonly channels: readonly ReachableChannel[];
}

/**
 * The words beside a form (the enquiry, access help): the heading, what happens next, AMPM's channels
 * once it has given them, and the note that AMPM opens every account. Rendered on the server and handed
 * to the form, which lays the page out.
 */
export function ContactIntro({ title, lead, note, channels }: ContactIntroProps) {
  return (
    <div className="flex flex-col gap-4 md:gap-5.5">
      <SectionHeading as="h1" id={CONTACT_HEADING_ID}>
        {title}
      </SectionHeading>
      <p className={cn(textStyles({ tone: "body" }), "text-lg md:max-w-md md:text-xl")}>{lead}</p>
      <ContactChannelList channels={channels} />
      <p className={cn(textStyles({ tone: "muted" }), "md:max-w-lg")}>{note}</p>
    </div>
  );
}
