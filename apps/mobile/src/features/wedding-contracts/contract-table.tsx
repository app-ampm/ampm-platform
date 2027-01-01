import { View } from "react-native";

import { clientAmount, type WeddingContract } from "@ampm/core";
import { DataTable, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";
import { Cost, Price } from "@/features/wedding-budget/budget-amounts";
import { weddingContractHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import {
  contractDays,
  contractMark,
  contractSummary,
  isWithSupplier,
  otherSide,
} from "./contracts.format";

type Column = DataTableColumn<WeddingContract>;

const WITH: Column = {
  key: "with",
  header: "With",
  width: 140,
  grow: true,
  render: (contract) => (
    <Text weight="semibold" tone="primary" className="text-md" numberOfLines={2}>
      {otherSide(contract)}
    </Text>
  ),
};

const FOR: Column = {
  key: "for",
  header: "For",
  width: 150,
  grow: true,
  render: (contract) => {
    const days = contractDays(contract);
    return (
      <View>
        <Text className="text-md" numberOfLines={3}>
          {contract.title}
        </Text>
        {days ? (
          <Text tone="muted" className="text-sm">
            {days}
          </Text>
        ) : null}
      </View>
    );
  },
};

/** What the client pays is no secret from the client; what AMPM pays is marked as the team's own. */
const amountColumn = (isOurs: boolean): Column => ({
  key: "amount",
  header: isOurs ? "We pay" : "They pay",
  width: 124,
  align: "end",
  internal: isOurs,
  render: (contract) =>
    isWithSupplier(contract) ? (
      <Cost amount={contract.cost} />
    ) : (
      <Price amount={clientAmount(contract.amount.minor)} none="Nothing yet" isStrong />
    ),
});

const STANDING: Column = {
  key: "standing",
  header: "Where it stands",
  width: 186,
  minWidth: 160,
  render: (contract) => <StatusMark {...contractMark(contract, new Date())} />,
};

// 574 in all, which fits beside the note from 1280 up.
export interface ContractTableProps {
  readonly projectId: string;
  /** With one kind of side only: the client, the hotels or the vendors. */
  readonly contracts: readonly WeddingContract[];
}

/** A wedding's contracts with one side, from 768 up (AContracts): who with, what for, what is paid, where it stands. */
export function ContractTable({ projectId, contracts }: ContractTableProps) {
  const link = usePageLink();
  return (
    <TablePanel>
      <DataTable
        columns={[WITH, FOR, amountColumn(contracts.some(isWithSupplier)), STANDING]}
        rows={contracts}
        keyExtractor={({ id }) => id}
        rowLink={({ id }) => link(weddingContractHref(projectId, id))}
        rowAccessibilityLabel={contractSummary}
        testID="contracts-table"
      />
    </TablePanel>
  );
}
