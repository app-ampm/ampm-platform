import type { ReactNode } from "react";
import { View } from "react-native";

import { Icon, Row, Text } from "@ampm/ui";

export interface RowEndProps {
  /** How it stands: `WaitingWords`, a `StatusMark`, plain words. */
  readonly mark: ReactNode;
  /** Whose it is, or on which day. */
  readonly below?: string | undefined;
}

/**
 * The end of a row that opens something (AProblems, ALostFound): how it stands, a quiet word under it, and the way in.
 *
 *   <PhoneRow trailing={<RowEnd mark={<WaitingWords>4 minutes</WaitingWords>} below="Zoya" />} … />
 */
export const RowEnd = ({ mark, below }: RowEndProps) => (
  <Row gap={3} align="center" className="max-w-48 shrink-0 md:max-w-64">
    <View className="shrink items-end gap-0.5">
      {mark}
      {below ? (
        <Text tone="muted" className="text-right text-sm">
          {below}
        </Text>
      ) : null}
    </View>
    <Icon name="arrow-right" size="sm" tone="accent" />
  </Row>
);
