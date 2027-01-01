import { Children, isValidElement, type ReactNode } from "react";
import { View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import { alignClass, gapClass, type Align, type Gap } from "./layout.styles";
import { useLayoutAt, type LayoutAt } from "./use-layout-at";

export interface ColumnsProps extends Omit<ViewProps, "children"> {
  readonly children?: ReactNode;
  /** Each column's share of the row, in order: `[1.5, 1]` is D4's first row. Equal by default. */
  readonly ratios?: readonly number[] | undefined;
  /** Side by side from this window width (default `lg`, 1024); stacked below it. */
  readonly at?: LayoutAt | undefined;
  /** Between the columns, and between them stacked (default 4.5: the 18 between the mocks' panels). */
  readonly gap?: Gap | undefined;
  /** Between them once stacked, where that is not `gap` too: 72 across a page is 36 down a phone. */
  readonly stackedGap?: Gap | undefined;
  /**
   * The last column first once they are stacked: what a phone has to act on comes before the rest (APlan). The
   * reading order follows.
   */
  readonly isLastFirst?: boolean | undefined;
  /** Side by side: `stretch` (default) gives every column the row's height. */
  readonly align?: Align | undefined;
  readonly className?: string;
}

/** A child's key from `Children.toArray`, or its place when it has none (text). */
function keyOf(child: ReturnType<typeof Children.toArray>[number], index: number) {
  return isValidElement(child) && child.key !== null ? child.key : index;
}

/**
 * Panels side by side in shares of the row, as the desktop boards lay them (Portal-Enquiry
 * 1.2 : 1, Portal-Home 1.5 : 1), stacked in order on narrower windows. Each child is one
 * column; empty children (null, false) take none. The tree is the same at every width, so a column
 * keeps its state when the window crosses the breakpoint.
 *
 *   <Columns ratios={[1.5, 1]}>
 *     <HotelSearchCard />
 *     <PlanCard />
 *   </Columns>
 */
export function Columns({
  children,
  ratios,
  at = "lg",
  gap = 4.5,
  stackedGap = gap,
  isLastFirst = false,
  align = "stretch",
  className,
  ...rest
}: ColumnsProps) {
  const isRow = useLayoutAt(at);
  // Each keeps the key of its place, so a column that moves keeps its state.
  const columns = Children.toArray(children).map((child, index) => ({ child, index }));
  if (isLastFirst && !isRow) columns.unshift(...columns.splice(-1));
  return (
    <View
      className={cn(
        isRow ? "flex-row" : "flex-col",
        gapClass[isRow ? gap : stackedGap],
        isRow ? alignClass[align] : "items-stretch",
        className,
      )}
      {...rest}
    >
      {columns.map(({ child, index }) => (
        <View
          key={keyOf(child, index)}
          // A column's share is a number the caller picks, so it is a style rather than a class.
          style={isRow ? { flexGrow: ratios?.[index] ?? 1, flexBasis: 0, minWidth: 0 } : undefined}
        >
          {child}
        </View>
      ))}
    </View>
  );
}
