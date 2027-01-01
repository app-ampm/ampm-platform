import type { ReactNode } from "react";

import { Section, Stack } from "@ampm/ui";

export interface HotelFormSectionProps {
  readonly title: string;
  /** One line on how to fill it in, where its boxes don't say so themselves. */
  readonly lead?: string | undefined;
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * One part of the hotel's form page (AHotelEdit's "What families read"): its heading and its boxes, straight on the
 * page. In a sheet the groups are `ProfileSection`s.
 *
 *   <HotelFormSection title="Where it is" testID="hotel-location">…boxes…</HotelFormSection>
 */
export function HotelFormSection({ title, lead, children, testID }: HotelFormSectionProps) {
  return (
    <Section title={title} lead={lead} testID={testID}>
      <Stack gap={4.5}>{children}</Stack>
    </Section>
  );
}
