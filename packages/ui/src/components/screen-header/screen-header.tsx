import type { ReactNode } from "react";
import { Pressable, View, type ViewProps } from "react-native";

import { uiCopy } from "../../copy";
import { useLargeText } from "../../hooks/use-large-text";
import { cn } from "../../lib/cn";
import { focusRingStyles } from "../../lib/surface-styles";
import { Card } from "../card";
import { Icon } from "../icon";
import { Text } from "../text";
import {
  screenHeaderActionsStyles,
  screenHeaderBackStyles,
  screenHeaderBodyStyles,
  screenHeaderStyles,
  screenHeaderSubtitleStyles,
  screenHeaderTextStyles,
  screenHeaderTitleGroupStyles,
  screenHeaderTitleRowStyles,
  screenHeaderTitleStyles,
  type ScreenHeaderSize,
  type ScreenHeaderVariant,
} from "./screen-header.styles";

export interface ScreenHeaderProps extends Omit<ViewProps, "children"> {
  readonly title: string;
  /** A last word set in the accent: `title="Welcome" emphasis="back."` reads "Welcome back." as one heading. */
  readonly emphasis?: string | undefined;
  /** The small line over the title: "Friday 6 Nov 2026", "Hello, Ananya". */
  readonly eyebrow?: string | undefined;
  readonly subtitle?: string | undefined;
  /** Shows the way back, an arrow and words, over the title; navigation stays with the app. */
  readonly onBack?: (() => void) | undefined;
  /** Where it goes: "All places", "My enquiries". Defaults to "Back". */
  readonly backLabel?: string | undefined;
  /** At the right of the title: an Avatar, a count Badge, a small action. */
  readonly trailing?: ReactNode;
  /** Right after the title, read with it: the record's StatusChip (T3 "Demo granted"). */
  readonly badge?: ReactNode;
  /**
   * The page's buttons or its section strip (T2 Board / List and New lead, T3, T4, T12): at the right
   * of the whole header from 768, wrapping under the subtitle on a phone.
   */
  readonly actions?: ReactNode;
  /** plain (default) · panel: the header on a card of its own, for a record's page (T3). */
  readonly variant?: ScreenHeaderVariant | undefined;
  /** title (default): 42, 60 from 1024 (the team's pages) · display: 50, 60, 76 and hero: 50, 76, 96 (the family's). */
  readonly size?: ScreenHeaderSize | undefined;
  /** Responsive sizes for the title and its emphasised word: `md:text-5xl`. */
  readonly titleClassName?: string | undefined;
  readonly className?: string;
  readonly testID?: string | undefined;
}

interface TitleProps {
  readonly title: string;
  readonly emphasis: string | undefined;
  readonly size: ScreenHeaderSize;
  readonly className: string | undefined;
  /** Takes the row's spare width; not when a badge follows it, which would then sit far right. */
  readonly grow: boolean;
}

function Title({ title, emphasis, size, className, grow }: TitleProps) {
  const sizeClass = cn(screenHeaderTitleStyles({ size }), className);
  return (
    <Text variant={size} className={cn(grow ? "flex-1" : "shrink", sizeClass)}>
      {title}
      {emphasis ? (
        <>
          {" "}
          {/* Part of the heading's text, not a second heading. */}
          <Text variant={size} tone="accent" accessibilityRole="none" className={sizeClass}>
            {emphasis}
          </Text>
        </>
      ) : null}
    </Text>
  );
}

type HeaderTextProps = Pick<
  ScreenHeaderProps,
  "title" | "emphasis" | "eyebrow" | "subtitle" | "trailing" | "badge" | "titleClassName"
> & { readonly size: ScreenHeaderSize; readonly back: ReactNode };

/** The title with its badge right after it and the trailing element at the row's end. */
function TitleRow(props: HeaderTextProps) {
  const { title, emphasis, trailing, badge, titleClassName, size } = props;
  // Large text: the title keeps 144, and a button that leaves it less goes to the next line.
  const canWrap = useLargeText();
  const heading = (
    <Title
      title={title}
      emphasis={emphasis}
      size={size}
      className={cn(titleClassName, canWrap && "min-w-36")}
      grow={!badge}
    />
  );
  return (
    <View className={cn(screenHeaderTitleRowStyles, canWrap && "flex-wrap")}>
      {badge ? (
        <View className={screenHeaderTitleGroupStyles}>
          {heading}
          {badge}
        </View>
      ) : (
        heading
      )}
      {trailing ? <View className="shrink-0">{trailing}</View> : null}
    </View>
  );
}

interface BackWordsProps {
  readonly label: string;
  readonly onPress: () => void;
}

/** "All places" with an arrow, over the title. */
function BackWords({ label, onPress }: BackWordsProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={cn(screenHeaderBackStyles, focusRingStyles)}
    >
      <Icon name="arrow-left" size="sm" />
      <Text variant="label" className="web:hover:underline">
        {label}
      </Text>
    </Pressable>
  );
}

/** The way back, the eyebrow, the title with its badge and trailing element, and the subtitle. */
function HeaderText(props: HeaderTextProps) {
  const { eyebrow, subtitle, size, back } = props;
  return (
    <View className={screenHeaderTextStyles}>
      {back}
      {eyebrow ? (
        <Text variant="eyebrow" className="pb-1.5">
          {eyebrow}
        </Text>
      ) : null}
      <TitleRow {...props} />
      {subtitle ? <Text className={screenHeaderSubtitleStyles({ size })}>{subtitle}</Text> : null}
    </View>
  );
}

/**
 * The top of a screen: the way back in words, an optional small line, the title (one
 * emphasised word at most) with a status badge after it and a trailing element at its right, and a
 * subtitle. The page's actions stand at the right of the whole block from 768 and wrap under
 * it on a phone; `variant="panel"` sets a record's header on a card of its own. The title is the
 * screen's heading for screen readers. Put it in `Screen`'s `header` slot.
 *
 *   <ScreenHeader title="Welcome" emphasis="back." subtitle="We sent a code to the number AMPM has for you." />
 *   <ScreenHeader eyebrow="Hello, Ananya" title="Find your venue" trailing={<Avatar name="Ananya Sharma" tone="highlight" />} />
 *   <ScreenHeader title="Udaipur" onBack={router.back} backLabel="All places" />
 *   <ScreenHeader size="hero" title="Welcome" emphasis="back." subtitle="Sign in with the mobile number AMPM has on file." />
 *   <ScreenHeader eyebrow="Leads and clients · 24 open" title="Pipeline" actions={<Button variant="primary">New lead</Button>} />
 *   <ScreenHeader variant="panel" title="Rohit Malhotra" badge={<StatusChip …/>} subtitle="Delhi · Dec 2027" actions={…} />
 */
export function ScreenHeader({
  onBack,
  backLabel = uiCopy.screenHeader.back,
  size = "title",
  variant = "plain",
  actions,
  className,
  ...rest
}: ScreenHeaderProps) {
  const { title, emphasis, eyebrow, subtitle, trailing, badge, titleClassName, ...view } = rest;
  const text = { title, emphasis, eyebrow, subtitle, trailing, badge, titleClassName, size };
  const Frame = variant === "panel" ? Card : View;
  const back = onBack ? <BackWords label={backLabel} onPress={onBack} /> : null;
  return (
    <Frame className={cn(screenHeaderStyles({ size, variant }), className)} {...view}>
      <View className={screenHeaderBodyStyles({ size })}>
        <HeaderText {...text} back={back} />
        {actions ? <View className={screenHeaderActionsStyles({ size })}>{actions}</View> : null}
      </View>
    </Frame>
  );
}
