import { Text } from "@ampm/ui";

import { useIsCutOff } from "./use-is-cut-off";

/**
 * What of a page isn't there while a phone is cut off, said once at its end.
 *
 *   <NeedsSignal>What is late, the money and the family’s answers need a signal.</NeedsSignal>
 */
export function NeedsSignal({ children }: { readonly children: string }) {
  if (!useIsCutOff()) return null;
  return (
    <Text tone="muted" testID="needs-signal">
      {children}
    </Text>
  );
}
