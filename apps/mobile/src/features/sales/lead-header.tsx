import { useStaffAccess } from "@ampm/api-client";
import type { LeadView } from "@ampm/core";
import { Button, ScreenHeader } from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";

import { isOpenLead, leadFacts } from "./sales.format";

/** An invitation creates the client account, so it needs that key; the server refuses it otherwise. */
const INVITE_PERMISSION = "crm.accounts.create";

export interface LeadHeaderProps {
  /** The lead once it has loaded; until then the header holds the back button and a plain title. */
  readonly lead: LeadView | undefined;
  readonly onBack: () => void;
  readonly onInvite: () => void;
}

/**
 * A lead's header (Admin-Lead): the name, where, when and how many, the ways to reach them and, while the
 * lead is open, the page's gold action, the invitation that turns them into a client.
 *
 *   <LeadHeader lead={lead} onBack={goBack} onInvite={() => setInviting(true)} />
 */
export function LeadHeader({ lead, onBack, onInvite }: LeadHeaderProps) {
  const canInvite = useStaffAccess().holds(INVITE_PERMISSION);
  const isOpen = lead !== undefined && isOpenLead(lead.status);
  return (
    <ScreenHeader
      onBack={onBack}
      title={lead?.name ?? "Lead"}
      subtitle={lead ? leadFacts(lead) : undefined}
      actions={
        lead ? (
          <>
            <ContactButtons
              name={lead.name}
              phone={lead.phone}
              email={lead.email}
              variants={["night", "night"]}
              testID="lead-contact"
            />
            {isOpen && canInvite ? (
              <Button onPress={onInvite} testID="lead-invite-open">
                Invite to subscribe
              </Button>
            ) : null}
          </>
        ) : undefined
      }
      testID="lead-header"
    />
  );
}
