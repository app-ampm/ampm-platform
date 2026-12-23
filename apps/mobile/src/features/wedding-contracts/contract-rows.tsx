import type { WeddingContract } from "@ampm/core";
import { ListItem } from "@ampm/ui";
import { View } from "react-native";

import { weddingContractHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { ContractMarks } from "./contract-marks";
import { contractDays, contractSummary, otherSide } from "./contracts.format";

export interface ContractRowsProps {
  readonly projectId: string;
  readonly contracts: readonly WeddingContract[];
}

/** One kind of a wedding's contracts, each a way to its page: who it is with, where it stands, what it comes to. */
export function ContractRows({ projectId, contracts }: ContractRowsProps) {
  const link = usePageLink();
  return (
    <View accessibilityRole="list">
      {contracts.map((contract) => (
        <ListItem
          key={contract.id}
          tone="plain"
          title={contract.title}
          titleLines={2}
          subtitle={[otherSide(contract), contractDays(contract)].filter(Boolean).join(". ")}
          footer={<ContractMarks contract={contract} size="sm" />}
          showChevron
          {...link(weddingContractHref(projectId, contract.id))}
          accessibilityLabel={contractSummary(contract)}
          testID={`contract-${contract.id}`}
        />
      ))}
    </View>
  );
}
