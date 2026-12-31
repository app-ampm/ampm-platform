import { useState, type ReactNode } from "react";

import {
  useAttachBillFile,
  useBillFileLink,
  useCancelBill,
  useWeddingBills,
} from "@ampm/api-client";
import type { WeddingBill, WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, InternalPanel, QueryErrorState, Stack, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { PartLoading, WeddingPartScreen } from "@/features/weddings/wedding-part-screen";
import { weddingPaymentsHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { AskWhySheet, type AskWords } from "./ask-why-sheet";
import { BillActions, BillHeading, type BillHeadingProps, type BillOpening } from "./bill-heading";
import { BillMoney, PaySheet } from "./bill-money";
import { BillSheet } from "./bill-sheet";
import { BILL_NOT_FOUND } from "./bills.format";
import { InvoicePaper } from "./invoice-paper";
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

/** Its file, which whoever writes a bill down gives it, and Finance replaces. */
function BillPaper({ wedding, bill }: BillOf) {
  const { writes, corrects } = usePaymentPermissions(wedding).bills;
  const attach = useAttachBillFile(wedding.id);
  const link = useBillFileLink(wedding.id, bill.id);
  const may = bill.file ? corrects : writes;
  const canAttach = may.includes(bill.party) && bill.status !== "cancelled";
  // The page's ivory card while its file is what is missing.
  const isWaiting = canAttach && !bill.file;
  return (
    <Panel title="Their invoice" tone={isWaiting ? "ivory" : "paper"} testID="bill-paper">
      <InvoicePaper
        invoice={bill}
        attach={{
          isPending: attach.isPending,
          mutateAsync: ({ file }) => attach.mutateAsync({ billId: bill.id, file }),
        }}
        canAttach={canAttach}
        isNext={isWaiting}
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

/** What only the team reads of it. */
function BillNotes({ notes }: { readonly notes: string | null }) {
  if (!notes) return null;
  return (
    <InternalPanel className="gap-2 md:p-6" testID="bill-notes">
      <Text variant="label">Notes</Text>
      <Text className="text-md">{notes}</Text>
    </InternalPanel>
  );
}

/** Whose bill it is heads the page, with what can be done about it. */
function BillHead({ wedding, ...rest }: BillHeadingProps) {
  const { supplier, number } = rest.bill;
  return (
    <WeddingHead
      wedding={wedding}
      section="payments"
      record={supplier.name}
      line={`Invoice ${number}`}
      actions={<BillActions {...rest} />}
    />
  );
}

function LoadedBill({ wedding, bill }: BillOf) {
  const { corrects, canPay } = usePaymentPermissions(wedding).bills;
  const [opening, setOpening] = useState<BillOpening | null>(null);
  const close = (): void => setOpening(null);
  const canCorrect = corrects.includes(bill.party);
  const on = { bill, canCorrect, onOpen: setOpening };
  return (
    <>
      <BillHead {...on} wedding={wedding} canPay={canPay} />
      <PageColumns
        look="close"
        ratio={1.5}
        main={
          <InternalPanel look="page" testID="bill-money">
            <Stack gap={9} className="lg:gap-12">
              <BillHeading {...on} wedding={wedding} />
              <BillMoney projectId={wedding.id} bill={bill} canPay={canPay} />
            </Stack>
          </InternalPanel>
        }
        side={
          <>
            <BillPaper wedding={wedding} bill={bill} />
            <BillNotes notes={bill.internalNotes} />
          </>
        }
      />
      {canCorrect ? (
        <BillSheet wedding={wedding} target={opening === "edit" ? bill : null} onClose={close} />
      ) : null}
      <CancelSheet wedding={wedding} bill={bill} isOpen={opening === "cancel"} onClose={close} />
      <PaySheet projectId={wedding.id} bill={bill} isOpen={opening === "pay"} onClose={close} />
    </>
  );
}

interface BodyProps {
  readonly wedding: WeddingProjectStaffView;
  readonly billId: string;
}

function BillBody({ wedding, billId }: BodyProps) {
  const bills = useWeddingBills(wedding.id);
  const goToSignIn = useGoToSignIn();
  const bill = bills.data?.items.find(({ id }) => id === billId);
  if (bill) return <LoadedBill wedding={wedding} bill={bill} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="payments" record="Invoice" />
      {bills.data ? <EmptyState icon="receipt" {...BILL_NOT_FOUND} testID="bill-none" /> : null}
      {bills.isPending ? <PartLoading testID="bill-loading" /> : null}
      {bills.isError && !bills.data ? (
        <QueryErrorState
          error={bills.error}
          onRetry={() => void bills.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: SIGN_IN }}
          notFound={BILL_NOT_FOUND}
        />
      ) : null}
    </>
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
      hasOwnHead
    >
      {(wedding) => <BillBody wedding={wedding} billId={billId} />}
    </WeddingPartScreen>
  );
}
