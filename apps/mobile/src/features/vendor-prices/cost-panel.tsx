import type { VendorOptionItem, WeddingProjectStaffView } from "@ampm/core";
import { InternalPanel } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";

import { useVendorPricePermissions } from "./use-vendor-price-permissions";
import { useWeddingPrices } from "./use-wedding-prices";
import { costFacts } from "./vendor-prices.format";

export interface CostPanelProps {
  readonly wedding: WeddingProjectStaffView;
  readonly option: VendorOptionItem;
}

/**
 * What the newest price costs AMPM and what it leaves, beside it (AOfferEdit): for who may know, and nothing at all, not
 * so much as the box, for anyone else. Nor while the same two stand in a draft's own fields.
 *
 *   <CostPanel wedding={wedding} option={option} />
 */
export function CostPanel({ wedding, option }: CostPanelProps) {
  const { readsCost, versionsOf } = useWeddingPrices(wedding);
  const { setsCost, rightsOn } = useVendorPricePermissions(wedding);
  const versions = versionsOf(option.id);
  const [newest] = versions;
  const isInFields = newest?.status === "draft" && setsCost && rightsOn(option, versions).canEdit;
  const facts = readsCost && !isInFields ? costFacts(newest) : null;
  if (!facts) return null;
  return (
    <InternalPanel label="Cost and margin. The family never sees this" testID="price-cost-shown">
      <FactRows
        isNarrow
        items={[
          { key: "cost", label: "Our cost", value: facts.cost },
          { key: "margin", label: "Margin", value: facts.margin },
          ...(facts.quote ? [{ key: "quote", label: "Their quote", value: facts.quote }] : []),
        ]}
      />
    </InternalPanel>
  );
}
