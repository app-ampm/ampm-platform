import { Button } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { OptionRows } from "./option-rows";
import type { VendorGroup } from "./vendor-options.format";

export interface OptionGroupProps {
  readonly projectId: string;
  readonly group: VendorGroup;
  /** Left out for someone who offers none. */
  readonly onAdd: (() => void) | undefined;
}

/** The vendors offered for one kind of work, on a card of their own, and the way to offer another. */
export function OptionGroup({ projectId, group, onAdd }: OptionGroupProps) {
  const { category, options } = group;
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
      <OptionRows projectId={projectId} options={options} />
    </Panel>
  );
}
