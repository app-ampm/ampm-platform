import { useClientPayments } from "@ampm/api-client";
import { clientAmount, formatAmount } from "@ampm/core";
import { Button, FactList, Link, Row, Skeleton } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { familyAccount } from "@/features/own-weddings/family-money";
import { weddingBudgetHref } from "@/features/own-weddings/own-wedding.format";
import { usePageLink } from "@/navigation/use-page-link";

import { useStatement } from "./use-statement";

interface AccountLinksProps {
  readonly projectId: string;
  readonly statement: ReturnType<typeof useStatement>;
}

/** Every line of it, and the statement to keep once there is one. */
function AccountLinks({ projectId, statement }: AccountLinksProps) {
  const link = usePageLink();
  return (
    <Row gap={6} align="center" wrap>
      <Link
        {...link(weddingBudgetHref(projectId))}
        variant="standalone"
        testID="after-account-open"
      >
        See every line
      </Link>
      {statement.isReady ? (
        <Button
          variant="link"
          loading={statement.isOpening}
          onPress={statement.open}
          accessibilityLabel="Download: your closing statement, as a PDF"
          testID="closing-statement-open"
        >
          Download
        </Button>
      ) : null}
    </Row>
  );
}

/**
 * What the wedding came to for its family (AFeedback): what AMPM billed, what of it is left to pay, every line of it on
 * the budget's own page, and the closing statement once AMPM has settled the account. Nothing while there is no invoice.
 *
 *   <AccountCard projectId={wedding.id} />
 */
export function AccountCard({ projectId }: { readonly projectId: string }) {
  const payments = useClientPayments(projectId);
  const statement = useStatement(projectId);
  if (payments.isPending) return <Skeleton className="h-48 w-full rounded-md" />;
  const account = payments.data ? familyAccount(payments.data.milestones) : null;
  if (!account) return null;
  const { billed, chip, line } = account;
  const isPaid = chip.tone === "success";
  const cameTo = formatAmount(clientAmount(billed));
  return (
    <Panel
      title={statement.isReady ? "Final account" : "Your account so far"}
      testID="after-account"
    >
      <FactList
        items={[
          { key: "billed", label: "It came to", title: cameTo },
          isPaid
            ? { key: "paid", label: "Paid", title: "All of it" }
            : { key: "paid", label: "To pay", title: chip.label, detail: line },
        ]}
      />
      <AccountLinks projectId={projectId} statement={statement} />
    </Panel>
  );
}
