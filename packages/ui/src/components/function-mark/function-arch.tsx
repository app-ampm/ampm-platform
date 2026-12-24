import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import { ArchGlyph } from "./arch-glyph";
import {
  functionColourStyles,
  functionScopeStyles,
  type FunctionColour,
} from "./function-mark.styles";

export interface FunctionArchProps extends Omit<ViewProps, "children"> {
  /** Its colour; `other` for one that is not among the four. */
  readonly of: FunctionColour;
  readonly width: number;
  readonly height: number;
  /** A few short lines, the function's name among them: they stand at the foot, in the colour's ink. */
  readonly children: ReactNode;
  readonly className?: string;
  readonly testID?: string | undefined;
}

/**
 * A wedding function as an arch filled with its colour, its day and its name inside (Main's four tiles).
 * The size is a number, because the outline is drawn for it; a small arch beside a name is a
 * `FunctionMark`.
 *
 *   <FunctionArch of="sangeet" width={81} height={120}>
 *     <Text weight="semibold">Sat</Text>
 *     <Text variant="heading">13</Text>
 *     <Text weight="bold">Sangeet</Text>
 *   </FunctionArch>
 */
export function FunctionArch({
  of,
  width,
  height,
  children,
  className,
  ...rest
}: FunctionArchProps) {
  const color = functionColourStyles[of];
  return (
    <View
      className={cn("shrink-0", color, className)}
      // The size the outline is drawn for.
      style={{ width, height }}
      {...rest}
    >
      {/* Absolute: the arch is the ground its words stand on. */}
      <View className="absolute inset-0" aria-hidden>
        <ArchGlyph width={width} height={height} className={color} />
      </View>
      <View className={cn("grow items-center justify-end px-1 pb-3", functionScopeStyles[of])}>
        {children}
      </View>
    </View>
  );
}
