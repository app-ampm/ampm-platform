import { View } from "react-native";

import { clientAmount, type HotelProposalClientView } from "@ampm/core";
import { cn, MoneyText, Row, Text } from "@ampm/ui";

import { lineShares, lineUnits, taxNote, type LineShare } from "./proposal-page.format";

export interface ProposalPriceProps {
  readonly proposal: HotelProposalClientView;
}

function TaxNote({ proposal }: ProposalPriceProps) {
  const note = taxNote(proposal.lines);
  if (!note) return null;
  return (
    <Text tone="muted" className="text-xs md:text-base">
      {note}
    </Text>
  );
}

function Total({ proposal }: ProposalPriceProps) {
  const { minor, currency } = proposal.clientTotal;
  return (
    <MoneyText
      amount={clientAmount(minor, currency)}
      variant="title"
      className="text-5xl lg:text-5.5xl"
      testID="proposal-total"
    />
  );
}

/** What each part takes of the total, as one bar. The rows under it say the same in figures. */
function SplitBar({ shares }: { readonly shares: readonly LineShare[] }) {
  const priced = shares.filter(({ line }) => line.totalAmount.minor > 0);
  return (
    <View
      aria-hidden
      className="my-1 flex-row gap-1 overflow-hidden rounded-full"
      testID="proposal-split"
    >
      {priced.map(({ line, fill }) => (
        // Each part is as wide as its share of the price: a measure, not a style.
        <View
          key={line.id}
          className={cn("h-3.5", fill)}
          style={{ flexGrow: line.totalAmount.minor, flexBasis: 0 }}
        />
      ))}
    </View>
  );
}

/** On a phone: the total, the bar, and a line for each colour in it. */
export function ProposalSplit({ proposal }: ProposalPriceProps) {
  const shares = lineShares(proposal.lines);
  return (
    <View className="gap-2">
      <Total proposal={proposal} />
      {shares.length > 1 ? <SplitBar shares={shares} /> : null}
      {shares.map(({ line, fill }) => (
        <Row key={line.id} gap={2.5} align="center" wrap className="min-h-9">
          <View aria-hidden className={cn("h-3.5 w-3.5 rounded-xs", fill)} />
          {/* Large text: what it is for keeps 144, and the amount goes to the next line. */}
          <Text tone="muted" className="min-w-36 flex-1 text-md">
            {line.description}
          </Text>
          <MoneyText
            amount={clientAmount(line.totalAmount.minor, line.totalAmount.currency)}
            variant="body"
            weight="extrabold"
            className="ml-auto text-md"
          />
        </Row>
      ))}
      <TaxNote proposal={proposal} />
    </View>
  );
}

/** At a desk: the total, then a ruled row for each part with what one of it costs. */
export function ProposalRows({ proposal }: ProposalPriceProps) {
  return (
    <View className="gap-3">
      <Total proposal={proposal} />
      <TaxNote proposal={proposal} />
      <View>
        {proposal.lines.map((line) => {
          const units = lineUnits(line);
          return (
            <Row
              key={line.id}
              gap={3}
              align="center"
              className="min-h-16 border-t border-subtle py-2"
            >
              <View className="min-w-0 flex-1">
                <Text weight="bold" className="text-lg">
                  {line.description}
                </Text>
                {units ? (
                  <Text tone="muted" className="text-md">
                    {units}
                  </Text>
                ) : null}
              </View>
              <MoneyText
                amount={clientAmount(line.totalAmount.minor, line.totalAmount.currency)}
                variant="body"
                weight="extrabold"
                className="text-lg"
              />
            </Row>
          );
        })}
      </View>
    </View>
  );
}
