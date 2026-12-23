import { useState, type ReactNode } from "react";

import {
  useAttachBillFile,
  useBillFileLink,
  useCancelBill,
  useWeddingBills,
} from "@ampm/api-client";
import type { WeddingBill, WeddingProjectStaffView } from "@ampm/core";
import {
  Button,
  Card,
  EmptyState,
  InternalFigure,
  InternalPanel,
  QueryErrorState,
  Row,
  Stack,
  StatusChip,
  Text,
} from "@ampm/ui";
import { View } from "react-native";

import { Panel } from "@/components/panel";
import { costText } from "@/features/wedding-budget/budget.format";
import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { PartLoading, WeddingPartScreen } from "@/features/weddings/wedding-part-screen";
import { weddingBudgetLineHref, weddingPaymentsHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { AskWhySheet, type AskWords } from "./ask-why-sheet";
import { BillMoney } from "./bill-money";
import { BillSheet } from "./bill-sheet";
import { BILL_NOT_FOUND, billChip } from "./bills.format";
import { InvoicePaper } from "./invoice-paper";
import { invoiceDays } from "./payments.format";
import { usePaymentPermissions } from "./use-payment-permissions";

const SIGN_IN = "Sign in to view this invoice";

const CANCEL: AskWords = {
  title: "Cancel this invoice?",
  description:
    "For one they took back, or that was written down twice. It stays here as the record, and comes off the budget line it was on.",
  confirm: "Cancel the invoice",
  done: "The invoice is cancelled",
  isDestructive: true,
  why: "Why it’s cancelled",
};

interface BillOf {
  readonly wedding: WeddingProjectStaffView;
  readonly bill: WeddingBill;
}

type BillOpening = "edit" | "cancel";

interface HeadingProps extends BillOf {
  readonly canCorrect: boolean;
  readonly onOpen: (opening: BillOpening) => void;
}

/** What this person may do about it, and the way to the budget line it is on. */
function BillActions({ wedding, bill, canCorrect, onOpen }: HeadingProps) {
  const link = usePageLink();
  const { canOpen: canReadBudget } = useBudgetPermissions(wedding);
  const { line, status } = bill;
  const canChange = canCorrect && status !== "cancelled";
  return (
    <Row gap={2.5} wrap>
      {canChange ? (
        <Button variant="secondary" icon="edit" onPress={() => onOpen("edit")} testID="bill-edit">
          Edit
        </Button>
      ) : null}
      {line && canReadBudget ? (
        <Button
          variant="secondary"
          {...link(weddingBudgetLineHref(wedding.id, line.id))}
          testID="bill-line-link"
        >
          {`For ${line.title}`}
        </Button>
      ) : null}
      {canChange && status === "issued" ? (
        <Button variant="ghost" onPress={() => onOpen("cancel")} testID="bill-cancel">
          Cancel it
        </Button>
      ) : null}
    </Row>
  );
}

/** Who it is from, what it asks for and where it stands. */
function BillHeading(props: HeadingProps) {
  const { bill } = props;
  const { supplier, number, cost } = bill;
  return (
    <Card
      tone="paper"
      className="gap-4 rounded-xl p-4.5 md:rounded-3xl md:px-7 md:py-6"
      testID="bill-heading"
    >
      <Stack gap={1.5}>
        <Text weight="semibold" tone="muted">{`Invoice ${number}`}</Text>
        <Text variant="title" accessibilityRole="header">
          {supplier.name}
        </Text>
        <Text tone="muted">{invoiceDays(bill)}</Text>
        <Row gap={2} align="center" wrap>
          <View>
            <StatusChip {...billChip(bill, new Date())} testID="bill-status" />
          </View>
          <InternalFigure>{costText(cost)}</InternalFigure>
        </Row>
      </Stack>
      <BillActions {...props} />
    </Card>
  );
}

/** Its file, which whoever writes a bill down gives it, and Finance replaces. */
function BillPaper({ wedding, bill }: BillOf) {
  const { writes, corrects } = usePaymentPermissions(wedding).bills;
  const attach = useAttachBillFile(wedding.id);
  const link = useBillFileLink(wedding.id, bill.id);
  const may = bill.file ? corrects : writes;
  return (
    <Panel title="The invoice" testID="bill-paper">
      <InvoicePaper
        invoice={bill}
        attach={{
          isPending: attach.isPending,
          mutateAsync: ({ file }) => attach.mutateAsync({ billId: bill.id, file }),
        }}
        canAttach={may.includes(bill.party) && bill.status !== "cancelled"}
        link={link}
      />
    </Panel>
  );
}

function CancelSheet({
  wedding,
  bill,
  isOpen,
  onClose,
}: BillOf & { readonly isOpen: boolean; readonly onClose: () => void }) {
  const cancel = useCancelBill(wedding.id, bill.id);
  const change = useSheetChange(onClose);
  return (
    <AskWhySheet
      words={isOpen ? CANCEL : null}
      onClose={onClose}
      isPending={cancel.isPending}
      onConfirm={(reason) =>
        change(cancel, { reason }, () => ({ title: CANCEL.done, tone: "success" }))
      }
      testID="bill-cancel-sheet"
    />
  );
}

function LoadedBill({ wedding, bill }: BillOf) {
  const { corrects, canPay } = usePaymentPermissions(wedding).bills;
  const [opening, setOpening] = useState<BillOpening | null>(null);
  const close = (): void => setOpening(null);
  const canCorrect = corrects.includes(bill.party);
  return (
    <Stack gap={4.5}>
      <BillHeading wedding={wedding} bill={bill} canCorrect={canCorrect} onOpen={setOpening} />
      <BillPaper wedding={wedding} bill={bill} />
      <BillMoney projectId={wedding.id} bill={bill} canPay={canPay} />
      {bill.internalNotes ? (
        <InternalPanel testID="bill-notes" className="md:rounded-3xl">
          <Text variant="label">Notes</Text>
          <Text>{bill.internalNotes}</Text>
        </InternalPanel>
      ) : null}
      {canCorrect ? (
        <BillSheet wedding={wedding} target={opening === "edit" ? bill : null} onClose={close} />
      ) : null}
      <CancelSheet wedding={wedding} bill={bill} isOpen={opening === "cancel"} onClose={close} />
    </Stack>
  );
}

interface BodyProps {
  readonly wedding: WeddingProjectStaffView;
  readonly billId: string;
}

function BillBody({ wedding, billId }: BodyProps) {
  const bills = useWeddingBills(wedding.id);
  const goToSignIn = useGoToSignIn();
  if (bills.data) {
    const bill = bills.data.items.find(({ id }) => id === billId);
    if (bill) return <LoadedBill wedding={wedding} bill={bill} />;
    return <EmptyState icon="receipt" {...BILL_NOT_FOUND} testID="bill-none" />;
  }
  if (bills.isPending) return <PartLoading testID="bill-loading" />;
  return (
    <QueryErrorState
      error={bills.error}
      onRetry={() => void bills.refetch()}
      onSignIn={goToSignIn}
      signIn={{ title: SIGN_IN }}
      notFound={BILL_NOT_FOUND}
    />
  );
}

export interface BillScreenProps {
  readonly projectId: string;
  readonly billId: string;
  readonly tabBar?: ReactNode;
}

/**
 * What one hotel or vendor asks AMPM to pay (TW-81, D-325): its file, the line of the budget it is for, and what AMPM
 * has paid on it. One that is not this person's, or that does not exist, reads the same.
 *
 *   <BillScreen projectId={projectId} billId={billId} tabBar={<AppTabBar />} />
 */
export function BillScreen({ projectId, billId, tabBar }: BillScreenProps) {
  return (
    <WeddingPartScreen
      projectId={projectId}
      section="payments"
      title="Invoice"
      home={weddingPaymentsHref(projectId)}
      backLabel="Back to the payments"
      signIn={SIGN_IN}
      notFound={BILL_NOT_FOUND}
      tabBar={tabBar}
      testID="bill"
    >
      {(wedding) => <BillBody wedding={wedding} billId={billId} />}
    </WeddingPartScreen>
  );
}
