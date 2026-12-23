import { clientAmount, type WeddingContract } from "@ampm/core";
import { InternalFigure, MoneyText, Row, StatusChip } from "@ampm/ui";
import { View } from "react-native";

import { amountWords, contractChip, isWithSupplier } from "./contracts.format";

/** What it comes to: the client's own figure as money, and what AMPM pays boxed as the team's alone. */
function Amount({ contract }: { readonly contract: WeddingContract }) {
  if (isWithSupplier(contract)) return <InternalFigure>{amountWords(contract)}</InternalFigure>;
  return (
    <MoneyText amount={clientAmount(contract.amount.minor)} variant="body" weight="extrabold" />
  );
}

export interface ContractMarksProps {
  readonly contract: WeddingContract;
  readonly size?: "sm" | "md" | undefined;
}

/** Where a contract stands and what it comes to, side by side. */
export function ContractMarks({ contract, size = "md" }: ContractMarksProps) {
  return (
    <Row gap={2} align="center" wrap className="shrink">
      <View>
        <StatusChip {...contractChip(contract.status)} size={size} testID="contract-status" />
      </View>
      <Amount contract={contract} />
    </Row>
  );
}
