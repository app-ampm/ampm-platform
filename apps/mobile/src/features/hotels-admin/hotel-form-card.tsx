import type { ReactNode } from "react";

import { Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

export interface HotelFormCardProps {
  readonly title: string;
  /** One line on how to fill it in, where its boxes don't say so themselves. */
  readonly description?: string | undefined;
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * One part of the hotel's form page: a card with its heading, then its boxes. In a sheet, whose paper is
 * already the card, the groups are `ProfileSection`s.
 *
 *   <HotelFormCard title="Where it is" testID="hotel-location">…boxes…</HotelFormCard>
 */
export function HotelFormCard({ title, description, children, testID }: HotelFormCardProps) {
  return (
    <Panel title={title} testID={testID}>
      <Stack gap={4}>
        {description ? (
          <Text variant="bodySmall" tone="muted">
            {description}
          </Text>
        ) : null}
        {children}
      </Stack>
    </Panel>
  );
}
