import { View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import { ArchGlyph } from "./arch-glyph";
import {
  functionMarkSizes,
  functionMarkStyles,
  type FunctionMarkSize,
  type WeddingFunction,
} from "./function-mark.styles";

export interface FunctionMarkProps extends Omit<ViewProps, "children"> {
  readonly of: WeddingFunction;
  readonly size?: FunctionMarkSize | undefined;
  readonly className?: string;
  readonly testID?: string | undefined;
}

/**
 * A small filled arch in a wedding function's colour, always beside the function's name: the colour
 * never says it alone, so the mark is hidden from screen readers.
 *
 *   <Row gap={3.5}><FunctionMark of="sangeet" size="lg" /><Text weight="bold">Sangeet</Text></Row>
 */
export function FunctionMark({ of, size = "md", className, ...rest }: FunctionMarkProps) {
  const color = functionMarkStyles[of];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      className={cn("shrink-0", color, className)}
      {...rest}
    >
      <ArchGlyph {...functionMarkSizes[size]} className={color} />
    </View>
  );
}
