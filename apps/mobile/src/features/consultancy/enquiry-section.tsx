import type { ReactNode } from "react";

import { Card, Row, Text } from "@ampm/ui";

export interface EnquirySectionProps {
  readonly title: string;
  /** `paper` (default) to read or decide on, `night` for what has already passed. */
  readonly tone?: "paper" | "night" | undefined;
  /** At the right of the title: a chip, an edit button. */
  readonly trailing?: ReactNode;
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/** One part of an enquiry, on a card that carries its own heading. */
export function EnquirySection({
  title,
  tone = "paper",
  trailing,
  children,
  testID,
}: EnquirySectionProps) {
  return (
    <Card tone={tone} className="gap-3 p-4.5 md:px-7 md:pb-5 md:pt-5.5" testID={testID}>
      <Row gap={3} justify="between" align="center" className="min-h-9">
        <Text variant="heading" accessibilityRole="header" className="flex-1 text-xl md:text-2xl">
          {title}
        </Text>
        {trailing}
      </Row>
      {children}
    </Card>
  );
}
