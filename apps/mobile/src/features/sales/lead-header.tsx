import type { LeadView } from "@ampm/core";
import { ScreenHeader } from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";

import { leadStanding } from "./sales.format";

export interface LeadHeaderProps {
  /** The lead once it has loaded; until then the header holds the back button and a plain title. */
  readonly lead: LeadView | undefined;
  readonly onBack: () => void;
}

/**
 * A lead's header (ALead): the name, how far they are and when they came, and the ways to reach them. What to do next is
 * on the ivory card under it.
 *
 *   <LeadHeader lead={lead} onBack={goBack} />
 */
export function LeadHeader({ lead, onBack }: LeadHeaderProps) {
  return (
    <ScreenHeader
      onBack={onBack}
      backLabel="Leads"
      title={lead?.name ?? "Lead"}
      subtitle={lead ? leadStanding(lead, new Date()) : undefined}
      actions={
        lead ? (
          <ContactButtons
            name={lead.name}
            phone={lead.phone}
            email={lead.email}
            testID="lead-contact"
          />
        ) : undefined
      }
      testID="lead-header"
    />
  );
}
