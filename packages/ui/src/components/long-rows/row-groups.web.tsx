import type { ViewProps } from "react-native";
import { View } from "react-native";

import type { RowGroupsProps } from "./row-groups";
import { heightsOf } from "./row-window";

/** What a browser knows and React Native's types do not. */
const skipped = (height: number): ViewProps["style"] =>
  ({
    contentVisibility: "auto",
    containIntrinsicBlockSize: `auto ${height}px`,
  }) as ViewProps["style"];

/**
 * The groups of a long list in a browser, which works out and paints only those near the window by itself. All of them
 * stay in the page, so its own search and a screen reader still find every row.
 */
export function RowGroups({ sizes, renderGroup }: RowGroupsProps) {
  const heights = heightsOf(sizes, new Map());
  return (
    <View>
      {sizes.map((_, index) => (
        <View key={index} style={skipped(heights[index] ?? 0)}>
          {renderGroup(index)}
        </View>
      ))}
    </View>
  );
}
