import type { ReactNode } from "react";

import { Row, Stack, Text } from "@ampm/ui";

export interface ListPartProps {
  readonly title: string;
  /** Beside the title: the way back to the whole list. */
  readonly trailing?: ReactNode;
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * One part of a list's page on a phone, in the team's new look, under its own heading: whoever needs something first,
 * then everyone else.
 *
 *   <ListPart title="After that"><RowList>…</RowList></ListPart>
 */
export function ListPart({ title, trailing, children, testID }: ListPartProps) {
  return (
    <Stack gap={2.5} testID={testID}>
      {/* A title keeps 112 for itself: with less, what stands beside it goes to the next line. */}
      <Row gap={3} justify="between" wrap className="min-h-9">
        <Text variant="heading" accessibilityRole="header" className="min-w-28 flex-1 text-xl">
          {title}
        </Text>
        {trailing}
      </Row>
      {children}
    </Stack>
  );
}
