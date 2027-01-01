import type { ComponentRef, ReactNode, Ref } from "react";
import { View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import { useScreenFrame } from "./screen-frame";
import { bandColumnStyles } from "./screen.styles";

export interface BandProps extends Omit<ViewProps, "children" | "ref"> {
  readonly children?: ReactNode;
  /** `ivory` for one part of a long page that is read rather than looked at (AHotel's "Getting there"). */
  readonly tone?: "page" | "ivory" | undefined;
  /** A rule over it, from edge to edge. */
  readonly isRuled?: boolean | undefined;
  /** The space over and under what it holds: `py-9 lg:py-18`. */
  readonly columnClassName?: string | undefined;
  readonly ref?: Ref<ComponentRef<typeof View>> | undefined;
}

/**
 * One part of a page that runs to the window's edges, on a `Screen` of `width="bands"`: its colour and its rule reach
 * them, what it holds keeps the page's own column and gutters.
 *
 *   <Screen width="bands"><Band isRuled columnClassName="py-9 lg:py-16"><Section title="Rooms">…</Section></Band></Screen>
 */
export function Band({
  children,
  tone = "page",
  isRuled = false,
  columnClassName,
  className,
  ...rest
}: BandProps) {
  const frame = useScreenFrame();
  return (
    <View
      className={cn(
        "flex w-full flex-col",
        tone === "ivory" && "on-ivory bg-surface",
        isRuled && "border-t border-subtle",
        className,
      )}
      {...rest}
    >
      <View className={cn(bandColumnStyles({ frame }), columnClassName)}>{children}</View>
    </View>
  );
}
