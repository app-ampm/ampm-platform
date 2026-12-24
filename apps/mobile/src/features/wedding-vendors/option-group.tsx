import { Button, useLayoutAt } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { OptionRows } from "./option-rows";
import { OptionTable, type OptionPrices } from "./option-table";
import type { VendorGroup } from "./vendor-options.format";

export interface OptionGroupProps {
  readonly projectId: string;
  readonly group: VendorGroup;
  /** Null for someone who reads no prices. */
  readonly prices: OptionPrices | null;
  /** Left out for someone who offers none. */
  readonly onAdd: (() => void) | undefined;
}

/**
 * The vendors offered for one kind of work, on a card of their own, and the way to offer another. With prices to
 * compare they are a table from 768 up.
 */
export function OptionGroup({ projectId, group, prices, onAdd }: OptionGroupProps) {
  const { category, options } = group;
  const isWide = useLayoutAt("md");
  return (
    <Panel
      title={category.name}
      trailing={
        onAdd ? (
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            onPress={onAdd}
            accessibilityLabel={`Add another for ${category.name}`}
            testID={`wedding-vendors-${category.id}-add`}
          >
            Add another
          </Button>
        ) : undefined
      }
      testID={`wedding-vendors-${category.id}`}
    >
      {prices && isWide ? (
        <OptionTable projectId={projectId} options={options} prices={prices} />
      ) : (
        <OptionRows projectId={projectId} options={options} figuresOf={prices?.figuresOf} />
      )}
    </Panel>
  );
}
