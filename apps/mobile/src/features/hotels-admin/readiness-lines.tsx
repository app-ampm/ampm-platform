import { Icon, Row, Stack, Text } from "@ampm/ui";

export interface ReadinessLinesProps {
  readonly lines: readonly {
    readonly key: string;
    readonly label: string;
    readonly isDone: boolean;
  }[];
  /** Each line's own is this with its key: "merge-checklist-photo". */
  readonly testID: string;
}

/**
 * What a hotel needs before clients see it, a line each, with whether it is done.
 *
 *   <ReadinessLines lines={missing} testID="hotel-switch-on" />
 */
export function ReadinessLines({ lines, testID }: ReadinessLinesProps) {
  return (
    <Stack gap={2}>
      {lines.map((line) => (
        <Row key={line.key} gap={2} align="center" testID={`${testID}-${line.key}`}>
          <Icon
            name={line.isDone ? "check-circle" : "alert-circle"}
            size="sm"
            tone="accent"
            label={line.isDone ? "Done" : "To do"}
          />
          <Text tone={line.isDone ? "muted" : "primary"} className="min-w-0 flex-1 text-md">
            {line.label}
          </Text>
        </Row>
      ))}
    </Stack>
  );
}
