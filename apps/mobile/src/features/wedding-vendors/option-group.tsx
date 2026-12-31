import { Button, Section, useLayoutAt } from "@ampm/ui";

import { ChosenOnPhone } from "./chosen-on-phone";
import { OptionRows } from "./option-rows";
import { OptionTable, type OptionPrices } from "./option-table";
import { chosenOf, kindTitle } from "./vendor-kinds.format";
import type { VendorGroup } from "./vendor-options.format";

export interface OptionGroupProps {
  readonly projectId: string;
  readonly group: VendorGroup;
  /** Null for someone who reads no prices. */
  readonly prices: OptionPrices | null;
  /** Left out for someone who offers none. */
  readonly onAdd: (() => void) | undefined;
}

/** On a phone the one the family chose comes first, on a card of its own, and the others are rows (AmVendors). */
function OnPhone({ projectId, group: { options }, prices }: Omit<OptionGroupProps, "onAdd">) {
  const chosen = chosenOf(options);
  const others = options.filter((option) => option !== chosen);
  return (
    <>
      {chosen ? (
        <ChosenOnPhone
          projectId={projectId}
          chosen={chosen}
          figures={prices?.figuresOf(chosen.id)}
        />
      ) : null}
      {others.length > 0 ? (
        <OptionRows projectId={projectId} options={others} figuresOf={prices?.figuresOf} />
      ) : null}
    </>
  );
}

/** The vendors offered for one kind of work, how many of them the family has, and the way to offer another. */
export function OptionGroup({ projectId, group, prices, onAdd }: OptionGroupProps) {
  const { category, options } = group;
  const isWide = useLayoutAt("md");
  return (
    <Section
      title={kindTitle(group)}
      trailing={
        onAdd ? (
          <Button
            variant="link"
            size="sm"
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
      {isWide ? (
        <OptionTable projectId={projectId} options={options} prices={prices} />
      ) : (
        <OnPhone projectId={projectId} group={group} prices={prices} />
      )}
    </Section>
  );
}
