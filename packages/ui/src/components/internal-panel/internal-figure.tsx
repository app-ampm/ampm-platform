import { View } from "react-native";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import { internalPanelStyles } from "../../lib/surface-styles";
import { Text } from "../text";

export interface InternalFigureProps {
  /** The figure, already written out: "₹47,90,000", "14.9%". */
  readonly children: string;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

/**
 * One of AMPM's own figures where there is no room for a whole `InternalPanel`: in a table or a list, a cost
 * or a margin in its own small dashed box. Staff screens only, as with the panel; a column of them carries
 * the closed eye in its heading (`internal` on the `DataTable` column).
 *
 *   <InternalFigure>{formatAmount(internalAmount(line.cost.minor))}</InternalFigure>
 */
export function InternalFigure({ children, className, testID }: InternalFigureProps) {
  return (
    <View className={cn(internalPanelStyles, "rounded px-2 py-1", className)} testID={testID}>
      <Text
        variant="data"
        weight="bold"
        accessibilityLabel={uiCopy.internalPanel.figure(children)}
        className="tabular-nums"
      >
        {children}
      </Text>
    </View>
  );
}
