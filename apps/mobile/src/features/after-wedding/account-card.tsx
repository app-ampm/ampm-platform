import { useClientPayments, useClosingStatement } from "@ampm/api-client";
import { clientAmount } from "@ampm/core";
import { Button, Card, MoneyText, Row, Skeleton, Stack, StatusChip, Text } from "@ampm/ui";

import { OpenStatement } from "@/features/own-weddings/open-statement";
import { familyAccount } from "@/features/own-weddings/family-money";
import { weddingBudgetHref } from "@/features/own-weddings/own-wedding.format";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

/**
 * What the wedding came to for its family (Portal-After): what AMPM billed, what of it is left to pay, every line of it on
 * the budget's own page, and the closing statement once AMPM has settled the account. Nothing while there is no invoice.
 *
 *   <AccountCard projectId={wedding.id} />
 */
export function AccountCard({ projectId }: { readonly projectId: string }) {
  const { isWide } = useWindowClass();
  const link = usePageLink();
  const payments = useClientPayments(projectId);
  const isSettled = useClosingStatement(projectId).data?.isReady === true;
  if (payments.isPending) return <Skeleton className="h-48 w-full rounded-xl md:rounded-3xl" />;
  const account = payments.data ? familyAccount(payments.data.milestones) : null;
  if (!account) return null;
  return (
    <Card
      tone={isWide ? "paper" : "night"}
      className="gap-3 rounded-xl p-4.5 md:h-full md:rounded-3xl md:p-7"
      testID="after-account"
    >
      <Row gap={2} justify="between" align="center" wrap>
        <Text weight="semibold" tone="muted">
          {isSettled ? "Final account" : "Your account so far"}
        </Text>
        <StatusChip {...account.chip} size="sm" testID="after-account-left" />
      </Row>
      <Stack gap={1}>
        <MoneyText amount={clientAmount(account.billed)} variant="display" />
        <Text tone="muted">{account.line}</Text>
      </Stack>
      <Row gap={2.5} wrap>
        <Button
          variant={isWide ? "ink" : "secondary"}
          {...link(weddingBudgetHref(projectId))}
          testID="after-account-open"
        >
          See every line
        </Button>
        {isSettled ? <OpenStatement projectId={projectId} label="Download" /> : null}
      </Row>
    </Card>
  );
}
