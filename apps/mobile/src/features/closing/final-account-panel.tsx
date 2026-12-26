import { useState } from "react";

import { useFinalAccount, useMe, useTeamClosingStatement } from "@ampm/api-client";
import type { FinalAccount, WeddingProjectStaffView } from "@ampm/core";
import {
  Button,
  Callout,
  InternalPanel,
  Row,
  SectionError,
  Skeleton,
  StatusChip,
  Text,
} from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { useOpenLink } from "@/features/hotels-admin/use-open-link";
import { costText, priceText } from "@/features/wedding-budget/budget.format";

import { AccountMissing } from "./account-missing";
import { AccountSheet } from "./account-sheet";
import { accountSteps, STEP_LABEL, type AccountStep } from "./account-steps";
import {
  accountChip,
  accountStory,
  leftWords,
  movedWords,
  restOf,
  returnedWords,
} from "./closing.format";
import type { AccountPermissions } from "./use-closing-permissions";

export interface FinalAccountPanelProps {
  readonly wedding: WeddingProjectStaffView;
  readonly may: AccountPermissions;
}

/** What the family knows of its own money. */
function FamilyFigures({ now }: Pick<FinalAccount, "now">) {
  return (
    <FactRows
      items={[
        { key: "agreed", label: "Agreed", value: priceText(now.agreed) },
        { key: "billed", label: "Invoiced", value: priceText(now.billed) },
        { key: "paid", label: "Paid", value: priceText(now.paid) },
        { key: "owed", label: "Still to come", value: priceText(now.owed) },
      ]}
    />
  );
}

/** What it cost AMPM and what is left, for the team's eyes alone. */
function OwnFigures({ now, unpaid }: Pick<FinalAccount, "now" | "unpaid">) {
  const others = { key: "other", label: "Other costs", value: costText(now.otherCost) };
  const rest = { key: "rest", label: "Still to pay", value: costText(restOf(unpaid)) };
  return (
    <InternalPanel testID="account-costs">
      <FactRows
        items={[
          { key: "hotels", label: "Hotels", value: costText(now.hotelCost) },
          { key: "vendors", label: "Vendors", value: costText(now.vendorCost) },
          ...(now.otherCost.minor === 0 ? [] : [others]),
          { key: "cost", label: "Cost in all", value: costText(now.cost) },
          { key: "left", label: "What is left", value: leftWords(now) },
          ...(unpaid.length === 0 ? [] : [rest]),
        ]}
      />
    </InternalPanel>
  );
}

/** What changed since the account was prepared, or why it came back. */
function AccountNews({ account }: { readonly account: FinalAccount }) {
  const moved = movedWords(account);
  const returned = returnedWords(account);
  if (moved) return <Callout kind="warning" title={moved} testID="account-moved" />;
  return returned ? <Callout kind="warning" title={returned} testID="account-returned" /> : null;
}

function StatementButton({ projectId }: { readonly projectId: string }) {
  const link = useTeamClosingStatement(projectId);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(undefined, callbacks));
  return (
    <Button
      variant="secondary"
      icon="external-link"
      loading={link.isPending}
      onPress={open}
      testID="account-statement"
    >
      See the family’s statement
    </Button>
  );
}

interface AccountProps extends FinalAccountPanelProps {
  readonly account: FinalAccount;
}

function Account({ wedding, may, account }: AccountProps) {
  const [step, setStep] = useState<AccountStep | null>(null);
  const myId = useMe().data?.principal.userId ?? null;
  const steps = accountSteps(account, { may, myId, isClosing: wedding.status === "closure" });
  const { main, canGoBack, note } = steps;
  return (
    <Panel
      title="Final account"
      trailing={<StatusChip {...accountChip(account)} />}
      testID="final-account"
    >
      <Text tone="muted">{accountStory(account)}</Text>
      <AccountNews account={account} />
      <FamilyFigures now={account.now} />
      <OwnFigures now={account.now} unpaid={account.unpaid} />
      <AccountMissing projectId={wedding.id} missing={account.missing} />
      {note ? <Text tone="muted">{note}</Text> : null}
      <Row gap={2.5} wrap>
        {main ? (
          <Button onPress={() => setStep(main)} testID={`account-${main}`}>
            {STEP_LABEL[main]}
          </Button>
        ) : null}
        {account.status === "draft" ? null : <StatementButton projectId={wedding.id} />}
        {canGoBack ? (
          <Button variant="ghost" onPress={() => setStep("back")} testID="account-back">
            {account.status === "approved" ? "Take the approval back" : "Send it back"}
          </Button>
        ) : null}
      </Row>
      <AccountSheet {...{ account, step }} projectId={wedding.id} onClose={() => setStep(null)} />
    </Panel>
  );
}

/**
 * TW-84, what a wedding came to in the end (Admin-Closing, D-426): added up from what is there, prepared by one person and
 * approved by another. All of it but the family's own figures stands under "Only the team sees this".
 *
 *   <FinalAccountPanel wedding={wedding} may={may.account} />
 */
export function FinalAccountPanel({ wedding, may }: FinalAccountPanelProps) {
  const { data, isError, error, refetch } = useFinalAccount(wedding.id);
  if (data) return <Account {...{ wedding, may }} account={data} />;
  if (!isError) return <Skeleton className="h-96 w-full rounded-3xl" testID="account-loading" />;
  return <SectionError title="Final account" error={error} onRetry={() => void refetch()} />;
}
