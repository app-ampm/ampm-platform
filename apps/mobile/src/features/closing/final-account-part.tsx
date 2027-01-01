import { useState } from "react";

import { useFinalAccount, useMe } from "@ampm/api-client";
import type { FinalAccount, WeddingProjectStaffView } from "@ampm/core";
import { Callout, Section, SectionError, Skeleton, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { PageColumns } from "@/components/page-columns";
import { StatusMark } from "@/components/status-mark";
import { priceText } from "@/features/wedding-budget/budget.format";

import { AccountCosts } from "./account-costs";
import { AccountMissing } from "./account-missing";
import { AccountNext } from "./account-next";
import { AccountSheet } from "./account-sheet";
import { accountSteps, type AccountStep } from "./account-steps";
import { accountMark, accountStory, movedWords, returnedWords } from "./closing.format";
import type { AccountPermissions } from "./use-closing-permissions";

const TITLE = "Final account";

export interface FinalAccountPartProps {
  readonly wedding: WeddingProjectStaffView;
  readonly may: AccountPermissions;
}

/** What changed since the account was prepared, or why it came back. */
function AccountNews({ account }: { readonly account: FinalAccount }) {
  const moved = movedWords(account);
  const returned = returnedWords(account);
  if (moved) return <Callout kind="warning" title={moved} testID="account-moved" />;
  return returned ? <Callout kind="warning" title={returned} testID="account-returned" /> : null;
}

/**
 * What the family knows of its own money. What is owed is counted on its invoices, so it is all there is to come only
 * once everything agreed is on one.
 */
function FamilyFigures({ account }: { readonly account: FinalAccount }) {
  const { agreed, billed, paid, owed } = account.now;
  const isAllInvoiced = billed.minor >= agreed.minor;
  return (
    <Section title={TITLE} trailing={<StatusMark {...accountMark(account)} />}>
      <AccountNews account={account} />
      <FactRows
        items={[
          { key: "agreed", label: "Agreed", value: priceText(agreed) },
          { key: "billed", label: "Invoiced", value: priceText(billed) },
          { key: "paid", label: "Paid", value: priceText(paid) },
          {
            key: "owed",
            label: isAllInvoiced ? "Still to come" : "Invoiced, not paid",
            value: owed.minor === 0 ? "Nothing" : priceText(owed),
          },
        ]}
      />
      <Text tone="muted" className="text-sm">
        {accountStory(account)}
      </Text>
    </Section>
  );
}

function Account({
  wedding,
  may,
  account,
}: FinalAccountPartProps & { readonly account: FinalAccount }) {
  const [step, setStep] = useState<AccountStep | null>(null);
  const myId = useMe().data?.principal.userId ?? null;
  const steps = accountSteps(account, { may, myId, isClosing: wedding.status === "closure" });
  return (
    <>
      <PageColumns
        look="close"
        ratio={1.5}
        main={
          <>
            <FamilyFigures account={account} />
            <AccountMissing projectId={wedding.id} missing={account.missing} />
          </>
        }
        side={
          <>
            <AccountCosts account={account} />
            <AccountNext {...{ account, steps }} projectId={wedding.id} onStep={setStep} />
          </>
        }
        testID="final-account"
      />
      <AccountSheet {...{ account, step }} projectId={wedding.id} onClose={() => setStep(null)} />
    </>
  );
}

/**
 * TW-84, what a wedding came to in the end (AFinal, D-426): added up from what is there, prepared by one person and
 * approved by another. All of it but the family's own figures stands behind the lock at its side.
 *
 *   <FinalAccountPart wedding={wedding} may={may.account} />
 */
export function FinalAccountPart({ wedding, may }: FinalAccountPartProps) {
  const { data, isError, error, refetch } = useFinalAccount(wedding.id);
  if (data) return <Account {...{ wedding, may }} account={data} />;
  if (!isError) return <Skeleton className="h-96 w-full rounded-md" testID="account-loading" />;
  return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
}
