import { View } from "react-native";

import { clientAmount, type ClientContract, type WeddingContract } from "@ampm/core";
import { InternalFigure, ListItem, MoneyText, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { weddingContractHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import {
  amountWords,
  contractDays,
  contractMark,
  contractSummary,
  isWithSupplier,
  otherSide,
} from "./contracts.format";

export interface ContractRowsProps {
  readonly projectId: string;
  readonly contracts: readonly WeddingContract[];
  /** They are all with one vendor, whose page this is: a row has what it is for in place of the name. */
  readonly isOfOne?: boolean;
}

/** What the client pays, at the row's end. */
function TheyPay({ amount }: Pick<ClientContract, "amount">) {
  return (
    <View className="items-end">
      <MoneyText
        amount={clientAmount(amount.minor)}
        variant="body"
        weight="semibold"
        className="text-md"
      />
      <Text tone="muted" className="text-sm">
        They pay
      </Text>
    </View>
  );
}

/** A wedding's contracts one under another, each a way to its page (AmContracts): who with, what for, where it stands. */
export function ContractRows({ projectId, contracts, isOfOne = false }: ContractRowsProps) {
  const link = usePageLink();
  const now = new Date();
  return (
    <RowList>
      {contracts.map((contract) => (
        <ListItem
          key={contract.id}
          tone="plain"
          title={isOfOne ? contract.title : otherSide(contract)}
          titleLines={2}
          subtitle={[isOfOne ? null : contract.title, contractDays(contract)]
            .filter(Boolean)
            .join(". ")}
          footer={
            <>
              <StatusMark {...contractMark(contract, now)} />
              {isWithSupplier(contract) ? (
                <InternalFigure>{amountWords(contract)}</InternalFigure>
              ) : null}
            </>
          }
          trailing={isWithSupplier(contract) ? undefined : <TheyPay amount={contract.amount} />}
          trailingAlign="start"
          {...link(weddingContractHref(projectId, contract.id))}
          accessibilityLabel={contractSummary(contract)}
          testID={`contract-${contract.id}`}
        />
      ))}
    </RowList>
  );
}
