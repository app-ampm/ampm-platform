import { View } from "react-native";

import type { VendorOptionItem } from "@ampm/core";
import { Button, Card, Stepper, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import type { PriceFigures } from "@/features/vendor-prices/vendor-prices.format";
import { priceText } from "@/features/wedding-budget/budget.format";
import { weddingVendorHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { chosenSteps } from "./vendor-kinds.format";
import { whatFor } from "./vendor-options.format";

export interface ChosenCardProps {
  readonly projectId: string;
  readonly chosen: VendorOptionItem;
  /** All that are offered for the same work, this one among them. */
  readonly options: readonly VendorOptionItem[];
  /** Its price; left out for someone who reads none. */
  readonly figures?: PriceFigures | undefined;
}

function factsOf({ chosen, figures }: ChosenCardProps, now: Date): readonly FactRow[] {
  const amount = figures?.version?.amount;
  return [
    ...(figures
      ? [
          {
            key: "price",
            label: "The family pays",
            value: amount ? priceText(amount) : "No price yet",
          },
        ]
      : []),
    { key: "for", label: "For", value: whatFor(chosen, now) },
    {
      key: "contact",
      label: "Their number",
      value: chosen.isContactShared ? "The family has it" : "Not shown to the family",
    },
  ];
}

/**
 * The vendor the family chose for a kind of work, beside all that were offered (AVendors): what it would do, its price,
 * how far it has come, and the way to its page, where what comes next is done. Nothing on it is AMPM's own.
 *
 *   <ChosenCard projectId={wedding.id} chosen={chosen} options={group.options} figures={figures} />
 */
export function ChosenCard(props: ChosenCardProps) {
  const { projectId, chosen, options, figures } = props;
  const link = usePageLink();
  const now = new Date();
  const { vendor, scopeText } = chosen;
  return (
    <Card
      tone="ivory"
      padding="none"
      className="gap-5.5 p-5 md:px-7 md:py-7.5"
      testID="vendor-chosen"
    >
      <View>
        <Text weight="semibold" tone="accent" className="pb-1.5 text-md">
          Chosen by the family
        </Text>
        <Text variant="heading" className="font-display-semibold md:text-4xl">
          {vendor.name}
        </Text>
        {scopeText ? (
          <Text className="pt-2.5 text-md" numberOfLines={6}>
            {scopeText}
          </Text>
        ) : null}
      </View>
      <FactRows items={factsOf(props, now)} isNarrow />
      <Stepper
        orientation="vertical"
        current={-1}
        steps={chosenSteps({ chosen, options, price: figures }, now)}
        testID="vendor-chosen-steps"
      />
      <Button
        fullWidth
        size="lg"
        {...link(weddingVendorHref(projectId, chosen.id))}
        accessibilityLabel={`Open ${vendor.name}`}
        testID="vendor-chosen-open"
      >
        {figures?.version ? "Open the proposal" : "Open"}
      </Button>
    </Card>
  );
}
