import type { ReactNode } from "react";
import { View } from "react-native";

/**
 * What stands beside a long list (its kinds, the record that is open): in a browser it stays in the window while the
 * list moves, and scrolls by itself where it is taller than the window. In the app it moves with the page. Its column
 * has to be as tall as the list's (`Columns` as it comes, not `align="start"`).
 *
 *   <Columns ratios={[3, 1]}><Rules /><StaysInView><RuleKindList /></StaysInView></Columns>
 */
export function StaysInView({ children }: { readonly children: ReactNode }) {
  return (
    <View className="web:sticky web:top-6 web:max-h-screen web:overflow-y-auto web:pb-12">
      {children}
    </View>
  );
}
