import type { VendorOptionItem } from "@ampm/core";
import { InternalFigure, ListItem, StatusChip, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { View } from "react-native";

import {
  figuresSummary,
  versionChip,
  type PriceFigures,
} from "@/features/vendor-prices/vendor-prices.format";
import { VendorCover } from "@/features/vendors/vendor-cover";
import { costText, percentText, priceText } from "@/features/wedding-budget/budget.format";
import { weddingVendorHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { OptionMarks } from "./option-marks";
import { optionSummary, whatFor } from "./vendor-options.format";

export interface OptionRowsProps {
  readonly projectId: string;
  readonly options: readonly VendorOptionItem[];
  /** What each would cost the family, and AMPM; left out for those nobody is asked about any more. */
  readonly figuresOf?: ((optionId: string) => PriceFigures) | undefined;
}

/** What the family would pay and where that stands; and, boxed, what the vendor asks and what that leaves AMPM. */
function Amounts({ version, quote }: PriceFigures) {
  const margin = version && "cost" in version ? version.marginPercent : null;
  return (
    <>
      {version ? (
        <View className="w-full flex-row flex-wrap items-center gap-2">
          <Text weight="bold">{`Client pays ${priceText(version.amount)}`}</Text>
          <StatusChip {...versionChip(version)} size="sm" />
        </View>
      ) : null}
      {quote ? <InternalFigure>{`They ask ${costText(quote.amount)}`}</InternalFigure> : null}
      {margin === null ? null : <InternalFigure>{`${percentText(margin)} margin`}</InternalFigure>}
    </>
  );
}

/** Vendors of a wedding, each a way to its page: what it is for, where it stands, and what it would cost. */
export function OptionRows({ projectId, options, figuresOf }: OptionRowsProps) {
  const link = usePageLink();
  const now = new Date();
  return (
    <RowList>
      {options.map((option, index) => {
        const figures = figuresOf?.(option.id);
        const spoken = [optionSummary(option, now), figures && figuresSummary(figures)];
        return (
          <ListItem
            key={option.id}
            tone="plain"
            leading={
              <VendorCover
                vendor={{ ...option.vendor, primaryCategory: option.category }}
                className="h-13 w-16 rounded-lg"
                isSmall
              />
            }
            title={option.vendor.name}
            titleLines={2}
            subtitle={whatFor(option, now)}
            footer={
              <>
                <OptionMarks option={option} size="sm" />
                {figures ? <Amounts {...figures} /> : null}
              </>
            }
            showChevron
            {...link(weddingVendorHref(projectId, option.id))}
            accessibilityLabel={spoken.filter(Boolean).join(", ")}
            className={index === 0 ? "border-t-0" : undefined}
            testID={`option-${option.id}`}
          />
        );
      })}
    </RowList>
  );
}
