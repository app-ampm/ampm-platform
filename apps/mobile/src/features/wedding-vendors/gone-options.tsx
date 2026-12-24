import { useState } from "react";

import { Button, Row, Stack } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { OptionRows, type OptionRowsProps } from "./option-rows";
import { vendorsCount } from "./vendor-options.format";

/** Those the family turned down and those AMPM took off, out of the way until somebody asks for them. */
export function GoneOptions({ projectId, options }: OptionRowsProps) {
  const [isOpen, setOpen] = useState(false);
  if (options.length === 0) return null;
  const label = `${vendorsCount(options.length)} turned down or taken off`;
  return (
    <Stack gap={3}>
      <Row>
        <Button
          variant="night"
          size="sm"
          iconEnd={isOpen ? "chevron-up" : "chevron-down"}
          aria-expanded={isOpen}
          onPress={() => setOpen(!isOpen)}
          testID="wedding-vendors-gone"
        >
          {label}
        </Button>
      </Row>
      {isOpen ? (
        <Panel title="No longer offered" testID="wedding-vendors-gone-list">
          <OptionRows projectId={projectId} options={options} />
        </Panel>
      ) : null}
    </Stack>
  );
}
