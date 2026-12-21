import { Icon, Row, Text } from "@ampm/ui";

export interface InternalHintProps {
  readonly text: string;
  readonly testID?: string | undefined;
}

/**
 * A line saying that what stands beside it never reaches a client, with the closed eye of an
 * `InternalPanel`, for a form or a list that is not itself inside one.
 *
 *   <InternalHint text="Clients never see this" />
 */
export function InternalHint({ text, testID }: InternalHintProps) {
  return (
    <Row gap={1.5} align="center" testID={testID}>
      <Icon name="eye-off" tone="inherit" size="sm" className="text-internal-ink" />
      <Text variant="label" tone="inherit" className="shrink text-internal-ink">
        {text}
      </Text>
    </Row>
  );
}
