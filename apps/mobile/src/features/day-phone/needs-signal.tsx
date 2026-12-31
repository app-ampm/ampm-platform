import { Icon, Row, Text } from "@ampm/ui";

import { useIsCutOff } from "./use-is-cut-off";

/**
 * What of a page isn't there while a phone is cut off, said once at its end.
 *
 *   <NeedsSignal>What is late, the money and the family’s answers need a signal.</NeedsSignal>
 */
export function NeedsSignal({ children }: { readonly children: string }) {
  if (!useIsCutOff()) return null;
  return (
    <Row gap={3} align="start" testID="needs-signal">
      <Icon name="lock" size="sm" tone="accent" className="mt-0.5" />
      <Text tone="muted" className="min-w-0 flex-1 text-md">
        {children}
      </Text>
    </Row>
  );
}
