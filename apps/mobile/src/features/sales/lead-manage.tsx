import { useState } from "react";

import type { LeadView } from "@ampm/core";
import { Button, ConfirmSheet, Row, Stack, Text } from "@ampm/ui";

import { LeadCloseSheet } from "./lead-close-sheet";
import { isOpenLead, nextLeadStatus } from "./sales.format";
import { useCanUpdateLead } from "./use-can-update-lead";
import { useLeadManage, type LeadManage as Manage } from "./use-lead-manage";

/** Take the lead on or let it go: "Hand it back" when it is yours, "Look after it" otherwise. */
function OwnerButton({ manage }: { readonly manage: Manage }) {
  const { isMine, myUserId, assigning, setOwner } = manage;
  if (isMine) {
    return (
      <Button
        variant="secondary"
        size="sm"
        loading={assigning}
        onPress={() => setOwner(null)}
        testID="lead-unassign"
      >
        Hand it back
      </Button>
    );
  }
  if (myUserId === undefined) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      loading={assigning}
      onPress={() => setOwner(myUserId)}
      testID="lead-assign-me"
    >
      Look after it
    </Button>
  );
}

/** Asks before a duplicate is merged, since a merge cannot be undone. */
function MergeSheet({
  manage,
  open,
  onClose,
}: {
  readonly manage: Manage;
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  return (
    <ConfirmSheet
      open={open}
      onClose={onClose}
      title="Merge this duplicate?"
      description="What has happened on this lead moves to the original and this lead closes. A merge can’t be undone."
      confirmLabel="Merge lead"
      destructive
      loading={manage.merging}
      onConfirm={() => manage.confirmMerge(onClose)}
      testID="lead-merge-confirm"
    />
  );
}

/** What can be done with the lead beside its stages: take it on or hand it back, merge a duplicate, close it. */
function ManageButtons({ lead }: { readonly lead: LeadView }) {
  const manage = useLeadManage(lead);
  const [closeOpen, setCloseOpen] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);
  return (
    <>
      <Row gap={2.5} wrap>
        <OwnerButton manage={manage} />
        {lead.duplicateOfLeadId ? (
          <Button
            variant="secondary"
            size="sm"
            onPress={() => setMergeOpen(true)}
            testID="lead-merge"
          >
            Merge duplicate
          </Button>
        ) : null}
        <Button
          variant="destructive"
          size="sm"
          onPress={() => setCloseOpen(true)}
          testID="lead-close"
        >
          Close the lead
        </Button>
      </Row>
      <LeadCloseSheet leadId={closeOpen ? lead.id : null} onClose={() => setCloseOpen(false)} />
      <MergeSheet manage={manage} open={mergeOpen} onClose={() => setMergeOpen(false)} />
    </>
  );
}

/**
 * What may be done with an open lead beside its next step, for who may change leads (`crm.leads.update`): take it on or
 * hand it back, merge a flagged duplicate into the original, and close it with a reason (moving it a stage on
 * stands with the stages, `LeadAdvanceButton`). A role that only reads leads (the hotel team, a project manager) sees
 * nothing here. Taking a lead is reversible so it does not confirm; closing and merging are not, so
 * each confirms first. A joined or closed lead is read-only, so this hides; the server is the real gate.
 * Its sheets' open state lives here, in a part that keeps its place at every width, so an open sheet survives a
 * resize.
 *
 *   <LeadManage lead={lead} />
 */
export function LeadManage({ lead }: { readonly lead: LeadView }) {
  const canUpdate = useCanUpdateLead();
  if (!canUpdate || !isOpenLead(lead.status)) return null;
  const needsOwner = nextLeadStatus(lead.status) !== null && lead.ownerUserId === null;
  return (
    <Stack gap={3} testID="lead-manage">
      {needsOwner ? (
        <Text tone="muted" className="text-sm" testID="lead-advance-needs-owner">
          Someone has to look after this lead before it can move on.
        </Text>
      ) : null}
      <ManageButtons lead={lead} />
    </Stack>
  );
}
