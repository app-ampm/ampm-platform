import { useState } from "react";

import type { LeadView } from "@ampm/core";
import { Avatar, Button, ConfirmSheet, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { LeadCloseSheet } from "./lead-close-sheet";
import { isOpenLead, nextLeadStatus } from "./sales.format";
import { useCanUpdateLead } from "./use-can-update-lead";
import { useLeadManage, type LeadManage } from "./use-lead-manage";

/** Take the lead on or let it go: "Hand it back" when it is yours, "Look after it" otherwise. */
function OwnerButton({ manage }: { readonly manage: LeadManage }) {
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

/** Who looks after the lead, with their initials; or that nobody does. */
function Owner({ lead }: { readonly lead: LeadView }) {
  if (!lead.ownerName) return <Text weight="extrabold">Nobody yet</Text>;
  return (
    <Row gap={3}>
      <Avatar name={lead.ownerName} tone="highlight" />
      <Text weight="extrabold" className="min-w-0 flex-1">
        {lead.ownerName}
      </Text>
    </Row>
  );
}

/** Asks before a duplicate is merged, since a merge cannot be undone. */
function MergeSheet({
  manage,
  open,
  onClose,
}: {
  readonly manage: LeadManage;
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
 * Who looks after an open lead, and for who may change leads (`crm.leads.update`) its way out: take it on or
 * hand it back, merge a flagged duplicate into the original, and close it with a reason (moving it a stage on
 * stands with the stages, `LeadAdvanceButton`). A role that only reads leads (the hotel team, a project
 * manager) sees who has it. Taking a lead is reversible so it does not confirm; closing and merging are not, so
 * each confirms first. A joined or closed lead is read-only, so the card hides; the server is the real gate.
 * Its sheets' open state lives here, in a card that keeps its place at every width, so an open sheet survives a
 * resize.
 *
 *   <LeadManageCard lead={lead} />
 */
export function LeadManageCard({ lead }: { readonly lead: LeadView }) {
  const canUpdate = useCanUpdateLead();
  if (!isOpenLead(lead.status)) return null;
  const needsOwner = nextLeadStatus(lead.status) !== null && lead.ownerUserId === null;
  return (
    <Panel title="Looked after by" testID="lead-manage">
      <Owner lead={lead} />
      {canUpdate && needsOwner ? (
        <Text tone="muted" className="text-md" testID="lead-advance-needs-owner">
          Someone has to look after this lead before it can move on.
        </Text>
      ) : null}
      {canUpdate ? <ManageButtons lead={lead} /> : null}
    </Panel>
  );
}
