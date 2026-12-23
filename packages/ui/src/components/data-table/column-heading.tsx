import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import { Icon } from "../icon";
import { Row } from "../layout";
import { Text } from "../text";

export interface ColumnHeadingProps {
  readonly header: string;
  /** AMPM's own figures: the closed eye stands before the name, and is said with it. */
  readonly internal?: boolean | undefined;
  readonly className?: string | undefined;
}

/** A column's name over a table, or beside its value on a phone. Internal to the DataTable. */
export function ColumnHeading({ header, internal = false, className }: ColumnHeadingProps) {
  if (!internal) {
    return (
      <Text variant="eyebrow" tone="muted" numberOfLines={1} className={cn(className)}>
        {header}
      </Text>
    );
  }
  return (
    <Row gap={1.5} className={cn(className)}>
      <Icon name="eye-off" tone="inherit" size="sm" className="text-internal-ink" />
      <Text
        variant="eyebrow"
        tone="inherit"
        numberOfLines={1}
        accessibilityLabel={uiCopy.internalPanel.figure(header)}
        className="text-internal-ink"
      >
        {header}
      </Text>
    </Row>
  );
}
