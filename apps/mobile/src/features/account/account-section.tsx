import type { ReactNode } from "react";

import { Card, Stack, Text } from "@ampm/ui";

export interface AccountSectionProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * One paper card of the account page and of its settings (Portal-Account), under its heading.
 *
 *   <AccountSection title="Tell me about">…</AccountSection>
 */
export function AccountSection({ title, children, testID }: AccountSectionProps) {
  return (
    <Card tone="paper" className="md:rounded-3xl md:px-7 md:pb-5 md:pt-5.5" testID={testID}>
      <Stack gap={3}>
        <Text variant="heading" accessibilityRole="header" className="text-xl md:text-2xl">
          {title}
        </Text>
        {children}
      </Stack>
    </Card>
  );
}
