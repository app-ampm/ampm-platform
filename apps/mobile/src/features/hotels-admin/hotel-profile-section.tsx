import type { ReactNode } from "react";

import { Stack, Text } from "@ampm/ui";

export interface ProfileSectionProps {
  /** The section's heading, read as a header: "Location and access". */
  readonly title: string;
  /** One line under the heading saying what the section holds or who sees it. */
  readonly description?: string | undefined;
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * A titled group of fields inside a sheet: a hairline, a heading, then its fields stacked on the sheet
 * itself. The room and venue forms group theirs this way; on a page, the hotel's own form uses
 * `HotelFormSection`.
 *
 *   <ProfileSection title="The room" testID="room-identity">…fields…</ProfileSection>
 */
export function ProfileSection({ title, description, children, testID }: ProfileSectionProps) {
  return (
    <Stack gap={4} className="border-t border-subtle pb-2 pt-4" testID={testID}>
      <Stack gap={1}>
        <Text variant="subheading" tone="primary" className="text-xl" accessibilityRole="header">
          {title}
        </Text>
        {description ? (
          <Text variant="bodySmall" tone="muted">
            {description}
          </Text>
        ) : null}
      </Stack>
      {children}
    </Stack>
  );
}
