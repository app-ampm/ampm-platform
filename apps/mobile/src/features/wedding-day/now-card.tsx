import type { ReactNode } from "react";
import { View } from "react-native";

import { Card, Row, Text } from "@ampm/ui";

export interface NowCardProps {
  /** What it is of the day: "Now", "Next". */
  readonly word?: string | undefined;
  /** When that is: "Since 20:15, until 20:45". */
  readonly when?: string | undefined;
  /** At its right: how the evening keeps to its plan. */
  readonly standing?: ReactNode;
  readonly children: ReactNode;
  readonly testID: string;
}

/**
 * The one ivory card of the day (ALive): what is now, or next, with when it is over it. Under each other on a phone, in one
 * line at a desk.
 *
 *   <NowCard word="Now" when="Since 20:15" standing={<Text>On time</Text>} testID="live-panel">…</NowCard>
 */
export function NowCard({ word, when, standing, children, testID }: NowCardProps) {
  return (
    <Card tone="ivory" padding="none" className="gap-4.5 px-5 py-6 md:px-9 md:py-8" testID={testID}>
      <Row gap={4} justify="between" align="start">
        <View className="min-w-0 flex-1 gap-x-2 md:flex-row md:flex-wrap">
          {word ? (
            <Text weight="semibold" tone="primary" className="text-sm">
              {word}
            </Text>
          ) : null}
          {when ? <Text className="text-sm">{when}</Text> : null}
        </View>
        {standing}
      </Row>
      {children}
    </Card>
  );
}

/** What the card is about, as large as it can be read from an arm’s length. */
export const NowTitle = ({
  children,
  testID,
}: {
  readonly children: string;
  readonly testID?: string | undefined;
}) => (
  <Text
    variant="heading"
    accessibilityRole="header"
    aria-level={2}
    className="font-display-semibold text-5xl md:text-6xl"
    testID={testID}
  >
    {children}
  </Text>
);

/** What is pressed there, side by side at a desk and one under another for a thumb. */
export const NowButtons = ({ children }: { readonly children: ReactNode }) => (
  <View className="gap-2.5 md:flex-row">{children}</View>
);
