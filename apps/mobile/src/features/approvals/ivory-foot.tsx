import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { cn } from "@ampm/ui";

/**
 * What waits for the reader's answer, on ivory along a phone's foot (AmApprovals): give it to a `Screen` as its `footer`.
 * The kit's bar has the page's colour and gutters of its own, so this reaches over them to the edges, and down behind the
 * phone's home line.
 *
 *   <Screen footer={<IvoryFoot><DesignAnswers … look="foot" /></IvoryFoot>}>…</Screen>
 */
export function IvoryFoot({ children }: { readonly children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      className={cn("on-paper -mx-5 -mt-4 bg-surface px-5 pt-4.5", bottom === 0 && "-mb-4 pb-5")}
      // The home line's height is the device's own measure.
      style={bottom > 0 ? { marginBottom: -bottom, paddingBottom: bottom } : undefined}
      testID="ivory-foot"
    >
      {children}
    </View>
  );
}
