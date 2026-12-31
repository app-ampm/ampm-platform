import { View } from "react-native";

import type { VendorOptionItem } from "@ampm/core";
import { InternalFigure, ListItem, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import {
  figuresSummary,
  versionChip,
  type PriceFigures,
} from "@/features/vendor-prices/vendor-prices.format";
import { costText, percentText, priceText } from "@/features/wedding-budget/budget.format";
import { weddingVendorHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { OptionNotes, OptionStanding } from "./option-marks";
import { optionSummary, whatFor } from "./vendor-options.format";

export interface OptionRowsProps {
  readonly projectId: string;
  readonly options: readonly VendorOptionItem[];
  /** What each would cost the family, and AMPM; left out for those nobody is asked about any more. */
  readonly figuresOf?: ((optionId: string) => PriceFigures) | undefined;
}

export interface PriceAndStandingProps extends Pick<PriceFigures, "version"> {
  /** It stands at the end of its row. */
  readonly isAtEnd?: boolean;
}

/** What the family would pay, over where that price stands with them. */
export function PriceAndStanding({ version, isAtEnd = false }: PriceAndStandingProps) {
  if (!version) return null;
  return (
    <View className={isAtEnd ? "items-end" : "items-start"}>
      <Text weight="semibold" tone="primary" className="text-md tabular-nums">
        {priceText(version.amount)}
      </Text>
      <Text tone="muted" className="text-sm">
        {versionChip(version).label}
      </Text>
    </View>
  );
}

/** Boxed, what the vendor asks and what that leaves AMPM: nothing for who may not know either. */
export function OwnFigures({ version, quote }: PriceFigures) {
  const margin = version && "cost" in version ? version.marginPercent : null;
  return (
    <>
      {quote ? <InternalFigure>{`They ask ${costText(quote.amount)}`}</InternalFigure> : null}
      {margin === null ? null : <InternalFigure>{`${percentText(margin)} margin`}</InternalFigure>}
    </>
  );
}

/** A vendor and its prices, as a screen reader says them. */
export function spokenOption(option: VendorOptionItem, figures: PriceFigures | undefined): string {
  return [optionSummary(option, new Date()), figures && figuresSummary(figures)]
    .filter(Boolean)
    .join(", ");
}

/** Vendors of a wedding, each a way to its page: what it is for, where it stands, and what it would cost (AmVendors). */
export function OptionRows({ projectId, options, figuresOf }: OptionRowsProps) {
  const link = usePageLink();
  const now = new Date();
  return (
    <RowList>
      {options.map((option) => {
        const figures = figuresOf?.(option.id);
        return (
          <ListItem
            key={option.id}
            tone="plain"
            title={option.vendor.name}
            titleLines={2}
            subtitle={whatFor(option, now)}
            footer={
              <>
                <OptionStanding option={option} />
                <OptionNotes option={option} />
                {figures ? <OwnFigures {...figures} /> : null}
              </>
            }
            trailing={
              figures?.version ? <PriceAndStanding version={figures.version} isAtEnd /> : undefined
            }
            trailingAlign="start"
            {...link(weddingVendorHref(projectId, option.id))}
            accessibilityLabel={spokenOption(option, figures)}
            testID={`option-${option.id}`}
          />
        );
      })}
    </RowList>
  );
}
