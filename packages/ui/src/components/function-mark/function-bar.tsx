import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import {
  functionScopeStyles,
  functionSurfaceStyles,
  type FunctionColour,
} from "./function-mark.styles";

export interface FunctionBarProps extends Omit<ViewProps, "children"> {
  /** Its colour; `other` for one that is not among the four. */
  readonly of: FunctionColour;
  /** How long it is, as a share of the room there is, from 0 to 1. It is never shorter than its words. */
  readonly share: number;
  /** A number, the function's name and a few words, in one line. */
  readonly children: ReactNode;
  readonly className?: string;
  readonly testID?: string | undefined;
}

/**
 * A wedding function as a bar in its colour, as long as its number beside the others' (App-Guests, Portal-Guests). The
 * words stand on it, so it needs no key; what is not about a function is drawn with a `ShareBar`.
 *
 *   <FunctionBar of="sangeet" share={236 / 251}>
 *     <Text variant="heading">236</Text>
 *     <Text weight="bold">Sangeet</Text>
 *   </FunctionBar>
 */
export function FunctionBar({ of, share, children, className, style, ...rest }: FunctionBarProps) {
  const length = Math.min(1, Math.max(0, share));
  return (
    <View
      className={cn(
        "min-h-14 max-w-full flex-row items-center gap-2 self-start rounded-lg px-3.5 py-2 md:min-h-20 md:gap-4 md:rounded-2xl md:px-6.5",
        functionSurfaceStyles[of],
        functionScopeStyles[of],
        className,
      )}
      // Its length is the number itself; its words may need more.
      style={[{ minWidth: `${length * 100}%` }, style]}
      {...rest}
    >
      {children}
    </View>
  );
}
