import {
  forwardRef,
  type ComponentRef,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from "react";
import { ActivityIndicator, Platform, Pressable, View, type PressableProps } from "react-native";

import { useLargeText } from "../../hooks/use-large-text";
import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { cn } from "../../lib/cn";
import { useGround } from "../../theme/ground";
import { pagePress, type PageHref } from "../link/page-press";
import { Icon, type IconName } from "../icon";
import { Text, textStyles } from "../text";
import {
  buttonIconSize,
  buttonLabelStyles,
  buttonLabelTone,
  buttonStyles,
  type ButtonSize,
  type ButtonVariant,
} from "./button.styles";

export interface ButtonProps extends Omit<
  PressableProps,
  "children" | "disabled" | "style" | "onPress"
> {
  /** The label. An icon-only button omits it and must give `accessibilityLabel`. */
  readonly children?: string | undefined;
  /**
   * primary (gold, one per screen), secondary (outline), highlight (deep peacock with a tick: mark done,
   * approve), here (peacock, a round button for what is on), ink (midnight, for a paper card), night and paper (a pill that keeps its colour on a photo or a card: back, map, heart),
   * ghost (text only), destructive (the alert colour).
   */
  readonly variant?: ButtonVariant | undefined;
  readonly size?: ButtonSize | undefined;
  /** Before the label. `highlight` has a tick unless this says otherwise; `null` leaves it out. */
  readonly icon?: IconName | null | undefined;
  /** Fills the icon in: a hotel that is saved. */
  readonly iconFilled?: boolean | undefined;
  readonly iconEnd?: IconName | undefined;
  readonly loading?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly fullWidth?: boolean | undefined;
  readonly onPress?: (() => void) | undefined;
  /** The page it opens: with it the button is a link, a real one in a browser. */
  readonly href?: PageHref | undefined;
  readonly className?: string;
}

interface ContentProps {
  readonly children: string | undefined;
  readonly icon: IconName | null;
  readonly iconFilled: boolean;
  readonly iconEnd: IconName | undefined;
  readonly variant: ButtonVariant;
  readonly size: ButtonSize;
  readonly disabled: boolean;
  readonly hidden: boolean;
}

function ButtonContent({ children, icon, iconFilled, iconEnd, hidden, ...look }: ContentProps) {
  const iconSize = buttonIconSize(look.size, !children);
  const tone = look.disabled ? "muted" : buttonLabelTone[look.variant];
  const isLargeText = useLargeText();
  return (
    <View className={cn("shrink flex-row items-center gap-2", hidden && "opacity-0")}>
      {icon ? <Icon name={icon} size={iconSize} tone={tone} filled={iconFilled} /> : null}
      {children ? (
        // A disabled label is a sentence ("Go live opens at 10 of 10"), so it may take a second line. So
        // may any label once the phone's text is large, rather than be cut to "Ask…".
        <Text
          variant="label"
          tone="inherit"
          numberOfLines={look.disabled || isLargeText ? 2 : 1}
          className={cn(buttonLabelStyles(look), "shrink")}
        >
          {children}
        </Text>
      ) : null}
      {iconEnd ? <Icon name={iconEnd} size={iconSize} tone={tone} /> : null}
    </View>
  );
}

/** "Mark done" and "Approve" carry a tick. */
function defaultIcon(variant: ButtonVariant, label: string | undefined): IconName | null {
  return variant === "highlight" && label ? "check" : null;
}

/**
 * The website's spinner is an SVG with a colour of its own, so it is told to take the class's; native
 * reads the colour out of the class by itself.
 */
const SPINNER_COLOUR = Platform.OS === "web" ? { color: "currentColor" } : {};

/** A spinner over the invisible label, in the label's ink; with reduced motion, a still ellipsis. */
function BusyIndicator({ variant }: { readonly variant: ButtonVariant }) {
  const reducedMotion = useReducedMotion();
  const tone = buttonLabelTone[variant];
  return (
    // Absolute: the indicator sits over the invisible label so the button keeps its size while busy.
    <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
      {reducedMotion ? (
        <Icon name="more" tone={tone} testID="button-spinner-still" />
      ) : (
        <ActivityIndicator
          className={textStyles({ tone, variant: "label" })}
          {...SPINNER_COLOUR}
          testID="button-spinner"
        />
      )}
    </View>
  );
}

/** A button that opens a page is a link; one that is off just now opens none. */
const pressOf = (onPress: (() => void) | undefined, href: PageHref | undefined) =>
  onPress ? pagePress({ href, onPress }) : { accessibilityRole: "button" as const };

/**
 * The one button: square corners and capitals, 48 tall (`sm` 44, `lg` 56). States: default, hover (web), pressed,
 * focus-visible (web, the 3px ring), disabled (dashed, with a label that says what would open it),
 * loading (keeps its size, announces busy). An icon without a label is a circle and needs
 * `accessibilityLabel`.
 *
 *   <Button onPress={requestDemo}>Request a demo</Button>
 *   <Button variant="highlight" onPress={approve}>Approve version 3</Button>
 *   <Button variant="secondary" size="sm" iconEnd="arrow-right">Choose</Button>
 *   <Button variant="paper" size="sm" icon="heart" accessibilityLabel="Save hotel" onPress={save} />
 *   <Button disabled>Go live opens at 10 of 10</Button>
 *   <Button href="/hotels" onPress={() => router.push("/hotels")}>Look at hotels</Button>
 */
export const Button: ForwardRefExoticComponent<
  ButtonProps & RefAttributes<ComponentRef<typeof Pressable>>
> = forwardRef<ComponentRef<typeof Pressable>, ButtonProps>(function Button(
  {
    children,
    variant = "primary",
    size = "md",
    icon,
    iconFilled = false,
    iconEnd,
    loading = false,
    disabled = false,
    fullWidth = false,
    onPress,
    href,
    className,
    accessibilityLabel,
    ...rest
  },
  ref,
) {
  const inactive = disabled || loading;
  const look = { variant, size, disabled };
  const ground = useGround();
  return (
    <Pressable
      ref={ref}
      {...pressOf(onPress, inactive ? undefined : href)}
      accessibilityLabel={accessibilityLabel ?? children}
      accessibilityState={{ disabled: inactive, busy: loading }}
      // react-native-web reads aria-*, not accessibilityState: the busy state reaches the browser too.
      aria-busy={loading}
      disabled={inactive}
      className={cn(buttonStyles({ ...look, ground, fullWidth, iconOnly: !children }), className)}
      {...rest}
    >
      <ButtonContent
        {...look}
        icon={icon === undefined ? defaultIcon(variant, children) : icon}
        iconFilled={iconFilled}
        iconEnd={iconEnd}
        hidden={loading}
      >
        {children}
      </ButtonContent>
      {loading ? <BusyIndicator variant={variant} /> : null}
    </Pressable>
  );
});
