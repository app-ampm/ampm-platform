import {
  forwardRef,
  type ComponentRef,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from "react";
import { Pressable, View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import { cardFrameStyles, type CardPadding, type CardTone } from "./card.styles";

export interface CardProps extends ViewProps {
  /** `sm` for a row, `md` (default) for a card, `lg` for a card that carries a screen. */
  readonly padding?: CardPadding | undefined;
  /**
   * `night` (default) for what you pass through, `paper` for what you read or decide on, `gold` for the
   * one thing that needs you, `peacock` for what is settled, a function's own colour, `flat` for a row
   * or an inner card, `internal` for staff-only cost and notes.
   */
  readonly tone?: CardTone | undefined;
  /** Makes the whole card a button; give `accessibilityLabel` when the content is not a sentence. */
  readonly onPress?: (() => void) | undefined;
  readonly className?: string;
}

/**
 * Festival Night's card: a solid colour that carries its own text colours. With `onPress` it becomes a
 * button with a hover tint on the web, a wash while pressed and the 3px focus ring.
 *
 *   <Card><Text variant="heading">Raj Niwas Palace</Text></Card>
 *   <Card tone="paper" padding="lg">…</Card>
 *   <Card tone="flat" onPress={open} accessibilityLabel="Open Bagh Mahal Retreat">…</Card>
 */
export const Card: ForwardRefExoticComponent<CardProps & RefAttributes<ComponentRef<typeof View>>> =
  forwardRef<ComponentRef<typeof View>, CardProps>(function Card(
    { padding = "md", tone = "night", onPress, className, children, ...rest },
    ref,
  ) {
    const classes = cn(cardFrameStyles({ tone, padding, pressable: Boolean(onPress) }), className);
    if (!onPress) {
      return (
        <View ref={ref} className={classes} {...rest}>
          {children}
        </View>
      );
    }
    return (
      <Pressable
        ref={ref}
        accessibilityRole="button"
        onPress={onPress}
        className={classes}
        {...rest}
      >
        {({ pressed }) => (
          <>
            {/* Absolute: the pressed wash lies behind the content and covers the padding too. */}
            {pressed ? <View className="absolute inset-0 bg-primary/8" /> : null}
            {children}
          </>
        )}
      </Pressable>
    );
  });
