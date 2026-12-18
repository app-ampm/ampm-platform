import { useEffect, useState } from "react";
import { useRouter } from "expo-router";

import { useResolveReconciliationItem } from "@ampm/api-client";
import {
  isAppError,
  reconciliationResolveRequest,
  type ReconciledPaymentView,
  type ReconciliationItemView,
} from "@ampm/core";
import { Button, Input, InternalPanel, Row, Sheet, Stack, Text, useToast } from "@ampm/ui";

import { Field } from "../admin/detail-field";
import { paymentAmountLabel } from "../accounts/payments.format";
import {
  itemAmounts,
  itemReference,
  itemTitle,
  itemWhen,
  kindHelp,
  kindLabel,
} from "./reconciliation.format";

/** The note form: validated by the same schema the API uses, then resolved. */
function useResolveForm(item: ReconciliationItemView | null, onClose: () => void) {
  const toast = useToast();
  const resolve = useResolveReconciliationItem();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  useEffect(() => {
    setNote("");
    setError(undefined);
  }, [item?.id]);
  const submit = (): void => {
    if (!item || resolve.isPending) return;
    const parsed = reconciliationResolveRequest.safeParse({ note });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message);
    resolve.mutate(
      { id: item.id, note: parsed.data.note },
      {
        onSuccess: () => {
          toast.show({ title: "Marked resolved", tone: "success" });
          onClose();
        },
        onError: (failure) =>
          toast.show({
            title: isAppError(failure) ? failure.message : "Could not resolve this",
            tone: "danger",
          }),
      },
    );
  };
  return { note, setNote, error, pending: resolve.isPending, submit };
}

/** The account and subscription a finding's payment belongs to, where Finance fixes the money. */
function RelatedLinks({
  payment,
  onClose,
}: {
  payment: ReconciledPaymentView;
  onClose: () => void;
}) {
  const router = useRouter();
  const subscriptionId = payment.relatedType === "subscription" ? payment.relatedId : null;
  const go = (open: () => void) => () => (onClose(), open());
  return (
    <Row gap={2} wrap>
      <Button
        variant="secondary"
        size="sm"
        onPress={go(() =>
          router.push({
            pathname: "/leads/accounts/[accountId]",
            params: { accountId: payment.accountId },
          }),
        )}
        testID="recon-open-account"
      >
        Open account
      </Button>
      {subscriptionId ? (
        <Button
          variant="secondary"
          size="sm"
          onPress={go(() => router.push(`/leads/subscriptions/${subscriptionId}`))}
          testID="recon-open-subscription"
        >
          Open subscription
        </Button>
      ) : null}
    </Row>
  );
}

/** The gateway's figures (fee and tax are internal amounts) and the related records. */
function ItemFacts({ item, onClose }: { item: ReconciliationItemView; onClose: () => void }) {
  return (
    <Stack gap={3}>
      <Text variant="bodySmall" tone="muted">
        {kindHelp(item.kind)}
      </Text>
      <InternalPanel label="Gateway and ledger">
        <Stack gap={2}>
          <Field label="Amounts" value={itemAmounts(item)} />
          <Field label="Reference" value={itemReference(item)} />
          {item.line?.fee ? (
            <Field label="Gateway fee" value={paymentAmountLabel(item.line.fee)} />
          ) : null}
        </Stack>
      </InternalPanel>
      {item.payment ? <RelatedLinks payment={item.payment} onClose={onClose} /> : null}
    </Stack>
  );
}

export interface ReconciliationSheetProps {
  /** The finding to look at, or null when the sheet is closed. */
  readonly item: ReconciliationItemView | null;
  /** Finance and the Super Admin resolve; the sheet is read-only to anyone else. */
  readonly canResolve: boolean;
  readonly onClose: () => void;
}

/**
 * A finding in full, and resolving it with a note (TW-80, D-239). Resolving changes no payment: Finance
 * fixes the money where it lives (Open account, Open subscription) and says here why it needs nothing
 * more. The note is audited.
 */
export function ReconciliationSheet({ item, canResolve, onClose }: ReconciliationSheetProps) {
  const form = useResolveForm(item, onClose);
  const open = item?.status === "open" && canResolve;
  return (
    <Sheet
      open={item !== null}
      onClose={onClose}
      title={item ? `${kindLabel(item.kind)}: ${itemTitle(item)}` : ""}
      testID="recon-sheet"
      footer={
        open ? (
          <Button fullWidth loading={form.pending} onPress={form.submit} testID="recon-resolve">
            Mark resolved
          </Button>
        ) : undefined
      }
    >
      {item ? (
        <Stack gap={4}>
          <ItemFacts item={item} onClose={onClose} />
          {open ? (
            <Input
              label="Why it needs nothing more"
              required
              value={form.note}
              onChangeText={form.setNote}
              placeholder="Refunded at the bank, discount agreed by Sales, …"
              errorText={form.error}
              multiline
              testID="recon-note"
            />
          ) : (
            <Field label={itemWhen(item)} value={item.resolutionNote ?? "No note"} />
          )}
        </Stack>
      ) : null}
    </Sheet>
  );
}
