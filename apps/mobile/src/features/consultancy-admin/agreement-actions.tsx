import { useState } from "react";

import { useTransitionServiceAgreement } from "@ampm/api-client";
import { formatDay, type ServiceAgreementStaffView, type ServiceAgreementStatus } from "@ampm/core";
import { Button, ConfirmSheet, Row, Stack, Text, useToast } from "@ampm/ui";

import { AgreementEditForm } from "./agreement-edit-form";
import { MarkSignedOfflineButton, ViewSignedCopyButton } from "./agreement-signed-copy";
import { errorMessage } from "./consultancy-admin.form";
import { EditRecord } from "./edit-record";
import { useRecordAccess } from "./use-record-access";

type Agreement = ServiceAgreementStaffView;

/** The step forward staff take at each status; `sent` has none, because the client accepts it. */
const FORWARD: Partial<
  Record<ServiceAgreementStatus, { to: ServiceAgreementStatus; label: string }>
> = {
  draft: { to: "sent", label: "Send to client" },
  accepted: { to: "active", label: "Activate: start the work" },
  active: { to: "completed", label: "Mark completed" },
};

const OPEN: ReadonlySet<ServiceAgreementStatus> = new Set(["draft", "sent", "accepted", "active"]);

/**
 * Where an agreement stands, in words: who it waits on, who accepted it and how, what activating does.
 * Exported for the tests; the card draws it above the actions.
 */
export function agreementStanding(agreement: Agreement): string | null {
  const on = agreement.acceptedAt ? ` on ${formatDay(agreement.acceptedAt)}` : "";
  switch (agreement.status) {
    case "draft":
      return "A draft. The client hasn’t seen it yet: send it when the terms are right.";
    case "sent":
      return "Sent. Waiting for the client to accept it in their portal.";
    case "accepted":
      return agreement.acceptedByUserId
        ? `Accepted by the client${on}. Activate it to start the paid work.`
        : `Signed outside the app, recorded${on}. Activate it to start the paid work.`;
    case "active":
      return "Active. The paid work can go ahead.";
    default:
      return null;
  }
}

/** Moves the agreement; a refused move says why (the API's words) and the list re-reads itself. */
function useMove(agreement: Agreement, enquiryId: string | null) {
  const toast = useToast();
  const transition = useTransitionServiceAgreement(agreement.id, enquiryId);
  const move = (status: ServiceAgreementStatus, onDone?: () => void): void =>
    transition.mutate(
      { status },
      {
        onSuccess: onDone,
        onError: (error) =>
          toast.show({
            title: errorMessage(error, "Could not move the agreement"),
            tone: "danger",
          }),
      },
    );
  return { move, pending: transition.isPending };
}

interface AgreementActionsProps {
  readonly agreement: Agreement;
  /** The hotel enquiry it belongs to; null for one drafted from the account (D-240). */
  readonly enquiryId: string | null;
}

/**
 * What staff can do with an agreement, per the feature 10.2 design: edit or send a draft; while it is sent, wait
 * for the client to accept in the portal, or mark it signed offline with its signed copy (staff never
 * accept it themselves); activate an accepted one, which starts the work and unlocks the chargeable
 * stages; complete an active one. Cancelling is final, so it asks first. Someone who
 * only reads agreements sees where it stands and its signed copy.
 */
export function AgreementActions({ agreement, enquiryId }: AgreementActionsProps) {
  const { canUpdate } = useRecordAccess(
    "crm.service_agreements",
    agreement.category === "hotel_assistance" ? "hotel" : "service",
  );
  const standing = agreementStanding(agreement);
  const isOpen = OPEN.has(agreement.status);
  if (!isOpen && !agreement.documentId) return null;
  return (
    <Stack gap={3}>
      {standing ? (
        <Text variant="bodySmall" tone="body" testID={`agreement-standing-${agreement.id}`}>
          {standing}
        </Text>
      ) : null}
      <Row gap={2.5} wrap align="center">
        {canUpdate && isOpen ? (
          <AgreementMoves agreement={agreement} enquiryId={enquiryId} />
        ) : agreement.documentId ? (
          <ViewSignedCopyButton agreementId={agreement.id} />
        ) : null}
      </Row>
    </Stack>
  );
}

/** What someone who works agreements can do with one still open, the way on first. */
function AgreementMoves({ agreement, enquiryId }: AgreementActionsProps) {
  const { move, pending } = useMove(agreement, enquiryId);
  const forward = FORWARD[agreement.status];
  return (
    <>
      {forward ? (
        <Button variant="secondary" size="sm" loading={pending} onPress={() => move(forward.to)}>
          {forward.label}
        </Button>
      ) : null}
      {agreement.status === "draft" ? (
        <EditRecord
          of={`the ${agreement.serviceName} agreement`}
          title="Edit the agreement"
          testID="agreement-edit"
        >
          {(done) => (
            <AgreementEditForm agreement={agreement} enquiryId={enquiryId} onDone={done} />
          )}
        </EditRecord>
      ) : null}
      {agreement.status === "sent" ? (
        <MarkSignedOfflineButton agreement={agreement} enquiryId={enquiryId} />
      ) : null}
      {agreement.documentId ? <ViewSignedCopyButton agreementId={agreement.id} /> : null}
      <CancelAgreement
        name={agreement.serviceName}
        pending={pending}
        onCancel={(done) => move("cancelled", done)}
      />
    </>
  );
}

function CancelAgreement({
  name,
  pending,
  onCancel,
}: {
  readonly name: string;
  readonly pending: boolean;
  readonly onCancel: (done: () => void) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="link" size="sm" disabled={pending} onPress={() => setOpen(true)}>
        Cancel agreement
      </Button>
      <ConfirmSheet
        open={open}
        onClose={() => setOpen(false)}
        title={`Cancel the ${name} agreement?`}
        description="A cancelled agreement cannot be reopened. Draft a new one if the client still wants the service."
        confirmLabel="Cancel agreement"
        cancelLabel="Keep it"
        destructive
        loading={pending}
        onConfirm={() => onCancel(() => setOpen(false))}
      />
    </>
  );
}
