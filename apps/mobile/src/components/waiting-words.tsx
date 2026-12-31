import { Icon, Row, Text } from "@ampm/ui";

/**
 * What waits for the reader, at the end of its row: gold words behind the waiting mark, "By 20 January" (AHomeSub, APlan).
 * What is done or on its way is plain words.
 *
 *   <WaitingWords>By 20 January</WaitingWords>
 */
export function WaitingWords({ children }: { readonly children: string }) {
  return (
    <Row gap={1.5} align="center">
      <Icon name="alert-circle" size="xs" tone="accent" />
      <Text weight="semibold" tone="accent" className="text-sm">
        {children}
      </Text>
    </Row>
  );
}
