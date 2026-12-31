import type { ReactNode } from "react";

import { Card, cn, Row, Text, type CardTone } from "@ampm/ui";

export interface PanelProps {
  readonly title: string;
  /** A panel, whichever of `paper` and `night` it is called; `ivory` for the one thing to act on. */
  readonly tone?: Extract<CardTone, "paper" | "night" | "ivory" | "gold" | "peacock"> | undefined;
  /** At the right of the title: a count, a chip, a small button. */
  readonly trailing?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

/**
 * One part of a team page on a card that carries its own heading (Admin-Account, Admin-Lead): the
 * heading in the display face, a small action or a chip at its right, then the content.
 *
 *   <Panel title="Who can sign in" trailing={<Button size="sm" variant="secondary">Add</Button>}>
 *     …
 *   </Panel>
 */
export function Panel({
  title,
  tone = "paper",
  trailing,
  children,
  className,
  testID,
}: PanelProps) {
  return (
    <Card
      tone={tone}
      className={cn("gap-3 rounded-xl p-4.5 md:rounded-3xl md:px-7 md:pb-5 md:pt-5.5", className)}
      testID={testID}
    >
      {/* A title keeps 144 for itself: with less, what stands beside it goes to the next line. */}
      <Row gap={3} justify="between" align="center" wrap className="min-h-9">
        <Text
          variant="heading"
          accessibilityRole="header"
          className="min-w-36 flex-1 text-2xl md:text-3xl"
        >
          {title}
        </Text>
        {trailing}
      </Row>
      {children}
    </Card>
  );
}
