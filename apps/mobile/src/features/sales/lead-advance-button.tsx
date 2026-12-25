import { useUpdateLead } from "@ampm/api-client";
import { isAppError, type LeadView } from "@ampm/core";
import { Button, useToast } from "@ampm/ui";

import { nextLeadStatus, statusLabel } from "./sales.format";
import { useCanUpdateLead } from "./use-can-update-lead";

/**
 * Moves an owned, open lead one stage on (`crm.leads.update`), beside the stages themselves. Reversible,
 * so it does not confirm. Hidden for a role that only reads leads, where there is no next stage in line,
 * and until someone looks after the lead: the server refuses a move past `new` without an owner, and the manage card says so.
 *
 *   <LeadAdvanceButton lead={lead} />
 */
export function LeadAdvanceButton({ lead }: { readonly lead: LeadView }) {
  const toast = useToast();
  const update = useUpdateLead(lead.id);
  const canUpdate = useCanUpdateLead();
  const next = nextLeadStatus(lead.status);
  if (!canUpdate || !next || lead.ownerUserId === null) return null;
  const advance = (): void => {
    if (update.isPending) return;
    update.mutate(
      { status: next },
      {
        onSuccess: () => toast.show({ title: `Moved to ${statusLabel(next)}`, tone: "success" }),
        onError: (error) =>
          toast.show({
            title: isAppError(error) ? error.message : "Could not move the lead",
            tone: "danger",
          }),
      },
    );
  };
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="arrow-right"
      loading={update.isPending}
      onPress={advance}
      testID="lead-advance"
    >
      {`Move to ${statusLabel(next).toLowerCase()}`}
    </Button>
  );
}
