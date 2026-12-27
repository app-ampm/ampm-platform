import type { ReactNode } from "react";

import { Stack, Text } from "@ampm/ui";

export interface PanelPartProps {
  readonly title: string;
  /** One line on what it says, or what to look out for. */
  readonly note?: string | undefined;
  readonly children: ReactNode;
  readonly testID?: string | undefined;
}

/** One table or list inside an open system's panel, under its own small heading. */
export function PanelPart({ title, note, children, testID }: PanelPartProps) {
  return (
    <Stack gap={2} className="pt-3" testID={testID}>
      <Text variant="subheading" weight="extrabold" accessibilityRole="header">
        {title}
      </Text>
      {note ? (
        <Text tone="muted" className="text-md">
          {note}
        </Text>
      ) : null}
      {children}
    </Stack>
  );
}
