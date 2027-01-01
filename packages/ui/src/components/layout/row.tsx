import { View, type ViewProps } from "react-native";

import { useLargeText } from "../../hooks/use-large-text";
import { cn } from "../../lib/cn";
import {
  alignClass,
  gapClass,
  justifyClass,
  type Align,
  type Gap,
  type Justify,
} from "./layout.styles";

export interface RowProps extends ViewProps {
  readonly gap?: Gap | undefined;
  readonly align?: Align | undefined;
  readonly justify?: Justify | undefined;
  /** Let children wrap onto the next line instead of shrinking. */
  readonly wrap?: boolean | undefined;
  readonly className?: string;
}

/** Horizontal flow, centred on the cross axis by default: `<Row gap={2} justify="between">`. */
export function Row({
  gap = 2,
  align = "center",
  justify = "start",
  wrap = false,
  className,
  ...rest
}: RowProps) {
  // Large text: no wider than its place, so that what doesn't fit goes to the next line.
  const isHeld = useLargeText() && wrap;
  return (
    <View
      className={cn(
        "flex-row",
        wrap && "flex-wrap",
        isHeld && "max-w-full",
        gapClass[gap],
        alignClass[align],
        justifyClass[justify],
        className,
      )}
      {...rest}
    />
  );
}
