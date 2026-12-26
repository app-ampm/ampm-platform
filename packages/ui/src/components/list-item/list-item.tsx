import {
  forwardRef,
  type ComponentRef,
  type ForwardRefExoticComponent,
  type ReactNode,
  type RefAttributes,
} from "react";
import { Pressable, View, type ViewProps } from "react-native";

import { useLargeText } from "../../hooks/use-large-text";
import { cn } from "../../lib/cn";
import { useGround } from "../../theme/ground";
import { pagePress, type PageHref } from "../link/page-press";
import { Icon } from "../icon";
import { Text } from "../text";
import { listItemStyles, type ListItemTone } from "./list-item.styles";

export interface ListItemProps extends Omit<ViewProps, "children"> {
  /** Manrope 700, on one line unless `titleLines` allows more; in full once the phone's text is large. */
  readonly title: string;
  /** How many lines the title may take: 2 where it is a sentence ("Your request is being checked"). */
  readonly titleLines?: 1 | 2 | 3 | undefined;
  /** Up to two lines under the title, muted, unless `subtitleLines` allows more. */
  readonly subtitle?: string | undefined;
  /** 4 where the subtitle names who or what is waited for, so that none of it is cut. */
  readonly subtitleLines?: 2 | 4 | undefined;
  /** Data under the subtitle, tabular: a price range, dates ("12–14 Feb"), a count. */
  readonly meta?: string | undefined;
  /**
   * A thumbnail (PhotoPlaceholder, Image) or an avatar before the text. Decorative: screen readers
   * skip it, since the title already names the row.
   */
  readonly leading?: ReactNode;
  /** A StatusChip or a figure after the text. Keep buttons out of a pressable row. */
  readonly trailing?: ReactNode;
  /** `start` sets it beside the title instead of the row's middle: the time of a message. */
  readonly trailingAlign?: "center" | "start" | undefined;
  /**
   * A StatusChip under the text instead of after it, for a row in a narrow column whose title must
   * stay readable (the chat queue).
   */
  readonly footer?: ReactNode;
  /** A chevron at the end, for rows that open a detail screen. */
  readonly showChevron?: boolean | undefined;
  /** Makes the whole row a button. */
  readonly onPress?: (() => void) | undefined;
  /** The page a press opens: with it the row is a link, a real one in a browser. */
  readonly href?: PageHref | undefined;
  /** `flat` (default) inside a card, `plain` under a rule, `night` or `paper` as a card on the page. */
  readonly tone?: ListItemTone | undefined;
  readonly accessibilityLabel?: string | undefined;
  readonly className?: string;
  readonly testID?: string | undefined;
}

interface TextBlockProps {
  readonly title: string;
  readonly titleLines: 1 | 2 | 3 | undefined;
  readonly subtitle: string | undefined;
  readonly subtitleLines: 2 | 4 | undefined;
  readonly meta: string | undefined;
  readonly footer: ReactNode;
}

function ListItemText(props: TextBlockProps) {
  const { title, titleLines = 1, subtitle, subtitleLines = 2, meta, footer } = props;
  // Large text runs to as many lines as it needs: a name cut to "My e…" names nothing.
  const isLargeText = useLargeText();
  const lines = (count: number) => (isLargeText ? undefined : count);
  return (
    <View className="min-w-0 flex-1 gap-0.5">
      <Text variant="subheading" accessibilityRole="none" numberOfLines={lines(titleLines)}>
        {title}
      </Text>
      {subtitle ? (
        <Text variant="bodySmall" tone="muted" numberOfLines={lines(subtitleLines)}>
          {subtitle}
        </Text>
      ) : null}
      {meta ? (
        <Text variant="data" tone="muted" numberOfLines={lines(1)}>
          {meta}
        </Text>
      ) : null}
      {footer ? <View className="mt-1.5 flex-row flex-wrap gap-2">{footer}</View> : null}
    </View>
  );
}

/** The thumbnail or avatar: decorative, so screen readers skip it (the title names the row). */
function ListItemLeading({ children }: { readonly children: ReactNode }) {
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="shrink-0"
    >
      {children}
    </View>
  );
}

interface RootProps extends Omit<ViewProps, "children"> {
  readonly onPress: (() => void) | undefined;
  readonly href: PageHref | undefined;
  readonly className: string;
  readonly children: ReactNode;
}

/** A link when the row opens a page, a button when it does something else, a plain view otherwise. */
const ListItemRoot = forwardRef<ComponentRef<typeof View>, RootProps>(function ListItemRoot(
  { onPress, href, children, ...rest },
  ref,
) {
  if (onPress) {
    return (
      <Pressable ref={ref} {...pagePress({ href, onPress })} {...rest}>
        {children}
      </Pressable>
    );
  }
  return (
    <View ref={ref} {...rest}>
      {children}
    </View>
  );
});

/**
 * A row inside a panel: a saved hotel in "My selection", an enquiry, a lead. Title, subtitle and
 * data meta, with an optional thumbnail or avatar before and a chip after. With `onPress` the row
 * is a button, or with `href` a link (44px target, hover and pressed fills, the focus ring). Once the phone's text is large the
 * words run in full and what stands after them goes underneath.
 *
 *   <ListItem
 *     title="Raj Niwas Palace"
 *     subtitle="Udaipur, Lake Pichola"
 *     leading={<PhotoPlaceholder scene="lake" className="h-10 w-12 rounded-sm" />}
 *     trailing={<StatusChip label="Available" tone="success" size="sm" />}
 *     onPress={() => openHotel(hotel.id)}
 *   />
 */
export const ListItem: ForwardRefExoticComponent<
  ListItemProps & RefAttributes<ComponentRef<typeof View>>
> = forwardRef<ComponentRef<typeof View>, ListItemProps>(function ListItem(
  {
    title,
    titleLines,
    subtitle,
    subtitleLines,
    meta,
    leading,
    trailing,
    trailingAlign = "center",
    footer,
    showChevron = false,
    onPress,
    href,
    tone = "flat",
    className,
    testID,
    ...rest
  },
  ref,
) {
  const look = { tone, pressable: Boolean(onPress), ground: useGround() };
  const classes = cn(listItemStyles(look), className);
  const isStacked = useLargeText();
  const under =
    isStacked && trailing ? (
      <>
        {trailing}
        {footer}
      </>
    ) : (
      footer
    );
  return (
    <ListItemRoot
      ref={ref}
      onPress={onPress}
      href={href}
      className={classes}
      testID={testID}
      {...rest}
    >
      {leading ? <ListItemLeading>{leading}</ListItemLeading> : null}
      <ListItemText
        title={title}
        titleLines={titleLines}
        subtitle={subtitle}
        subtitleLines={subtitleLines}
        meta={meta}
        footer={under}
      />
      {trailing && !isStacked ? (
        <View className={cn("shrink-0", trailingAlign === "start" && "self-start pt-1")}>
          {trailing}
        </View>
      ) : null}
      {showChevron ? (
        <Icon
          name="chevron-right"
          tone="muted"
          size="sm"
          testID={testID ? `${testID}-chevron` : undefined}
        />
      ) : null}
    </ListItemRoot>
  );
});
