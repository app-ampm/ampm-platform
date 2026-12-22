import { useEffect, useState } from "react";
import type { Href } from "expo-router";

import { useResolveReconciliationItem } from "@ampm/api-client";
import {
  isAppError,
  reconciliationResolveRequest,
  type ReconciledPaymentView,
  type ReconciliationItemView,
} from "@ampm/core";
import {
  Button,
  Input,
  InternalPanel,
  Row,
  Sheet,
  Stack,
  Text,
  useToast,
  type PageLink,
} from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { usePageLink } from "@/navigation/use-page-link";

import { paymentAmountLabel } from "../accounts/payments.format";
import { paymentStateLabel } from "./finance.format";
import { itemReference, itemTitle, itemWhen, kindHelp, kindLabel } from "./reconciliation.format";

/** The note: checked by the same schema the API uses, then saved as sorted. */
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
          toast.show({ title: "Marked as sorted", tone: "success" });
          onClose();
        },
        onError: (failure) =>
          toast.show({
            title: isAppError(failure) ? failure.message : "We couldn’t save that",
            tone: "danger",
          }),
      },
    );
  };
  return { note, setNote, error, pending: resolve.isPending, submit };
}

/** The client and the plan a payment belongs to, where Finance puts the money right. */
function RelatedLinks({
  payment,
  onClose,
}: {
  payment: ReconciledPaymentView;
  onClose: () => void;
}) {
  const link = usePageLink();
  const subscriptionId = payment.relatedType === "subscription" ? payment.relatedId : null;
  /** The sheet closes as the page opens over it. */
  const linkTo = (href: Href): PageLink => {
    const page = link(href);
    return { href, onPress: () => (onClose(), page.onPress()) };
  };
  return (
    <Row gap={2.5} wrap>
      <Button
        variant="secondary"
        size="sm"
        {...linkTo({
          pathname: "/leads/accounts/[accountId]",
          params: { accountId: payment.accountId },
        })}
        testID="recon-open-account"
      >
        Open the client
      </Button>
      {subscriptionId ? (
        <Button
          variant="secondary"
          size="sm"
          {...linkTo(`/leads/subscriptions/${subscriptionId}`)}
          testID="recon-open-subscription"
        >
          Open the plan
        </Button>
      ) : null}
    </Row>
  );
}

function factsOf(item: ReconciliationItemView): readonly FactRow[] {
  const { line, payment } = item;
  return [
    ...(line
      ? [{ key: "line", label: "To the bank", value: paymentAmountLabel(line.amount) }]
      : []),
    ...(payment
      ? [
          {
            key: "payment",
            label: "In AMPM",
            value: paymentAmountLabel(payment.amount),
            detail: paymentStateLabel(payment.status),
          },
        ]
      : []),
    ...(line?.fee ? [{ key: "fee", label: "Their fee", value: paymentAmountLabel(line.fee) }] : []),
    { key: "reference", label: "Look up", value: itemReference(item) },
  ];
}

/** Both sides' figures (the payment company's fee is an internal amount) and the records behind them. */
function ItemFacts({ item, onClose }: { item: ReconciliationItemView; onClose: () => void }) {
  return (
    <Stack gap={3}>
      <Text>{kindHelp(item.kind)}</Text>
      <InternalPanel>
        <FactRows items={factsOf(item)} />
      </InternalPanel>
      {item.payment ? <RelatedLinks payment={item.payment} onClose={onClose} /> : null}
    </Stack>
  );
}

export interface ReconciliationSheetProps {
  /** The payment to look at, or null when the sheet is closed. */
  readonly item: ReconciliationItemView | null;
  /** Finance and the Super Admin mark it as sorted; anyone else only reads. */
  readonly canResolve: boolean;
  readonly onClose: () => void;
}

/**
 * One payment that needs a look, and marking it as sorted with a note (TW-80, D-239). That changes no
 * payment: Finance puts the money right where it lives (Open the client, Open the plan) and says here why
 * it needs nothing more. The note is kept in the history.
 *
 *   <ReconciliationSheet item={opened} canResolve={canResolve} onClose={close} />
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
            Mark as sorted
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
              placeholder="e.g. Paid back at the bank, or a discount Sales agreed"
              errorText={form.error}
              multiline
              testID="recon-note"
            />
          ) : (
            <FactRows
              items={[{ key: "note", label: itemWhen(item), value: item.resolutionNote }]}
              isStacked
            />
          )}
        </Stack>
      ) : null}
    </Sheet>
  );
}
