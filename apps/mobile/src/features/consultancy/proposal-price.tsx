import { View } from "react-native";

import { clientAmount, type HotelProposalClientView } from "@ampm/core";
import { MoneyText, PriceBar, Text } from "@ampm/ui";

import { priceNote, priceParts } from "./proposal-page.format";

export interface ProposalPriceProps {
  readonly proposal: Pick<HotelProposalClientView, "clientTotal" | "lines">;
}

/**
 * What a version costs and what of (AProposal): the total large, whether the taxes are in it, and each part as wide on
 * one bar as its share, with its line under it. Client amounts only.
 */
export function ProposalPrice({ proposal }: ProposalPriceProps) {
  const { clientTotal, lines } = proposal;
  const note = priceNote(proposal);
  return (
    <View className="gap-4.5">
      <View className="gap-1.5">
        <MoneyText
          amount={clientAmount(clientTotal.minor, clientTotal.currency)}
          variant="stat"
          weight="normal"
          className="text-5.5xl lg:text-6xl xl:text-6.5xl"
          testID="proposal-total"
        />
        {note ? <Text className="text-md">{note}</Text> : null}
      </View>
      {lines.length > 0 ? <PriceBar parts={priceParts(lines)} testID="proposal-split" /> : null}
    </View>
  );
}
