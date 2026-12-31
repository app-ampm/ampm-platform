import type { SupplierContract, WeddingProjectStaffView } from "@ampm/core";
import { ListItem, Section, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { lineStatusChip } from "@/features/wedding-budget/budget.format";
import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { weddingBudgetLineHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

export interface ContractCoversProps {
  readonly wedding: WeddingProjectStaffView;
  readonly contract: SupplierContract;
  /** Whether the reader may still choose what it pays for. */
  readonly canEdit: boolean;
}

/** The lines of the budget a contract pays for, each a way to its page for someone who reads the budget. */
export function ContractCovers({ wedding, contract: { lines }, canEdit }: ContractCoversProps) {
  const link = usePageLink();
  const { canOpen } = useBudgetPermissions(wedding);
  return (
    <Section title="What it pays for" testID="contract-covers">
      {lines.length === 0 ? (
        <Text tone="muted">
          {canEdit
            ? "No line of the budget yet. Edit the contract to choose what it pays for."
            : "No line of the budget."}
        </Text>
      ) : null}
      <RowList>
        {lines.map(({ id, title, status }) => (
          <ListItem
            key={id}
            tone="plain"
            title={title}
            titleLines={2}
            trailing={<StatusMark {...lineStatusChip(status)} />}
            showChevron={canOpen}
            {...(canOpen ? link(weddingBudgetLineHref(wedding.id, id)) : {})}
            testID={`contract-covers-${id}`}
          />
        ))}
      </RowList>
    </Section>
  );
}
