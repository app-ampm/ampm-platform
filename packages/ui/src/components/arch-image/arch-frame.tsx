import { View } from "react-native";

import { archPath } from "../../lib/shapes";
import type { ArchFrameProps } from "./arch-frame.types";
import { ARCH_EDGE, archEdgeStyles } from "./arch-image.styles";

/** The browser cuts a box to the arch. React Native has no name for the property, so it isn't typed. */
function cut(width: number, height: number): object {
  return { width, height, clipPath: `path("${archPath(width, height)}")` };
}

/** On the web: the edge is a filled arch, and the picture a smaller arch inside it. */
export function ArchFrame({ width, height, edge, children }: ArchFrameProps) {
  if (edge === "none") return <View style={cut(width, height)}>{children}</View>;
  return (
    <View className={archEdgeStyles[edge]} style={cut(width, height)}>
      {/* Absolute: the edge's colour fills the whole arch, under the picture. */}
      <View className="absolute inset-0 bg-current" />
      <View
        style={[
          cut(width - 2 * ARCH_EDGE, height - ARCH_EDGE),
          { marginTop: ARCH_EDGE, marginLeft: ARCH_EDGE },
        ]}
      >
        {children}
      </View>
    </View>
  );
}
