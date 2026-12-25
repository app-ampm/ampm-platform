import {
  forwardRef,
  type ComponentRef,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from "react";
import { Pressable, View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import { useGround } from "../../theme/ground";
import { pagePress, type PageHref } from "../link/page-press";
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
  /** The page a press opens: with it the card is a link, a real one in a browser. */
  readonly href?: PageHref | undefined;
  /** The one of a list that is open: a line round it on a light page. Say it in words too (`aria-current`). */
  readonly selected?: boolean | undefined;
  readonly className?: string;
}

/**
 * Festival Night's card: a solid colour that carries its own text colours. With `onPress` it becomes a
 * button with a hover tint on the web, a wash while pressed and the 3px focus ring; with `href` too, a
 * link, for a card that opens a page.
 *
 *   <Card><Text variant="heading">Raj Niwas Palace</Text></Card>
 *   <Card tone="paper" padding="lg">…</Card>
 *   <Card tone="flat" onPress={open} accessibilityLabel="Open Bagh Mahal Retreat">…</Card>
 *   <Card href="/leads" onPress={() => router.push("/leads")}>…</Card>
 */
export const Card: ForwardRefExoticComponent<CardProps & RefAttributes<ComponentRef<typeof View>>> =
  forwardRef<ComponentRef<typeof View>, CardProps>(function Card(
    { padding = "md", tone = "night", onPress, href, selected, className, children, ...rest },
    ref,
  ) {
    const look = { tone, padding, pressable: Boolean(onPress), selected, ground: useGround() };
    const classes = cn(cardFrameStyles(look), className);
    if (!onPress) {
      return (
        <View ref={ref} className={classes} {...rest}>
          {children}
        </View>
      );
    }
    return (
      <Pressable ref={ref} {...pagePress({ href, onPress })} className={classes} {...rest}>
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
