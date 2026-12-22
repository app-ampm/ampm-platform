import {
  forwardRef,
  type ComponentRef,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from "react";
import { Pressable, type PressableProps } from "react-native";

import { cn } from "../../lib/cn";
import { pagePress, type PageHref } from "../link/page-press";
import { focusRingStyles } from "../../lib/surface-styles";
import { Icon } from "../icon";
import { Text } from "../text";

export interface TextActionProps extends Omit<PressableProps, "children" | "style" | "disabled"> {
  readonly label: string;
  readonly onPress: () => void;
  /** The page it opens, where it opens one: the action is then a link. */
  readonly href?: PageHref | undefined;
  readonly disabled?: boolean | undefined;
  readonly className?: string;
}

/**
 * The text action of a notice (Callout, Toast, OfflineBanner): Manrope 700 with an arrow in the accent
 * of the card it sits on, like the standalone Link but for a callback. The target is 44px tall while the row only takes its line's
 * height (the negative margins), so a notice stays as compact as its text. Hover dims it on the web,
 * pressing dims it further, and keyboard focus shows the ring.
 *
 *   <TextAction label="Retry now" onPress={retry} />
 */
export const TextAction: ForwardRefExoticComponent<
  TextActionProps & RefAttributes<ComponentRef<typeof Pressable>>
> = forwardRef<ComponentRef<typeof Pressable>, TextActionProps>(function TextAction(
  { label, onPress, href, disabled = false, className, accessibilityLabel, ...rest },
  ref,
) {
  return (
    <Pressable
      ref={ref}
      {...pagePress({ href: disabled ? undefined : href, onPress })}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      className={cn(
        "-my-3 min-h-touch min-w-touch flex-row items-center gap-1 self-start rounded-full",
        "web:transition-opacity web:duration-fast web:motion-reduce:transition-none",
        !disabled && "active:opacity-70 web:hover:opacity-80",
        focusRingStyles,
        className,
      )}
      {...rest}
    >
      <Text variant="label" weight="bold" tone={disabled ? "disabled" : "accent"}>
        {label}
      </Text>
      <Icon name="arrow-right" size="sm" tone={disabled ? "muted" : "accent"} />
    </Pressable>
  );
});
