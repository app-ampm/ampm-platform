import type { FinalAccount } from "@ampm/core";
import { ListItem, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { costText } from "@/features/wedding-budget/budget.format";
import { weddingBillHref, weddingMilestoneHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

export interface AccountMissingProps {
  readonly projectId: string;
  readonly missing: FinalAccount["missing"];
}

/** What a figure of the account still waits for, each a way to where it is put right. */
export function AccountMissing({ projectId, missing }: AccountMissingProps) {
  const link = usePageLink();
  if (missing.milestones.length + missing.bills.length === 0) return null;
  return (
    <Stack gap={1} testID="account-missing">
      <Text weight="extrabold" accessibilityRole="header">
        Before it can be prepared
      </Text>
      <RowList>
        {missing.milestones.map(({ id, name }) => (
          <ListItem
            key={id}
            tone="plain"
            title={`“${name}” has no invoice`}
            titleLines={2}
            subtitle="Send the family one, or let it go"
            showChevron
            {...link(weddingMilestoneHref(projectId, id))}
            testID={`account-milestone-${id}`}
          />
        ))}
        {missing.bills.map(({ id, supplier, number, amount }) => (
          <ListItem
            key={id}
            tone="plain"
            title={`${supplier}, bill ${number}`}
            titleLines={2}
            subtitle={`${costText(amount)}, on no line of the budget yet`}
            showChevron
            {...link(weddingBillHref(projectId, id))}
            testID={`account-bill-${id}`}
          />
        ))}
      </RowList>
    </Stack>
  );
}
