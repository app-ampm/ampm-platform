import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  View,
  type PlatformOSType,
  type ScrollViewProps,
  type ViewProps,
} from "react-native";
import { useSafeAreaInsets, type EdgeInsets } from "react-native-safe-area-context";

import type { FormRef } from "../../hooks/use-typed-field-in-view";
import { cn } from "../../lib/cn";
import { part, ScreenBody } from "./screen-body";
import { useScreenFrame } from "./screen-frame";
import {
  screenContentStyles,
  type ScreenEdges,
  screenFooterContentStyles,
  screenFooterStyles,
  type ScreenFooterTone,
  screenStyles,
  type ScreenWidth,
} from "./screen.styles";

export interface ScreenProps extends Omit<ViewProps, "children"> {
  readonly children?: ReactNode;
  /** Scrolls by default; `false` for screens that fill the window (chat, a map, a console). */
  readonly scroll?: boolean | undefined;
  /**
   * full (default): phone layouts · content: a centred 768 column (forms, one reading column) · wide: a
   * page that fills the window's frame · split: the same, for a page in columns (`screenContentStyles`).
   */
  readonly width?: ScreenWidth | undefined;
  /**
   * `inset` (default) keeps the content below the status bar and above the home indicator. `bleed` lets
   * it run under both, for a page that opens on a picture; the page then keeps its own words clear
   * (`useSafeAreaInsets`).
   */
  readonly edges?: ScreenEdges | undefined;
  /** Above the content, inside the gutter, scrolling with it: usually a ScreenHeader. */
  readonly header?: ReactNode;
  /** A sticky bar along the bottom (price and action, form actions). */
  readonly footer?: ReactNode;
  /** `night` (default) is the canvas; `cream` closes a page whose words stand on paper (a hotel's price); `paper` is a card to write on over the night. */
  readonly footerTone?: ScreenFooterTone | undefined;
  /** The TabBar, docked over the end of the content, which keeps room for it. */
  readonly tabBar?: ReactNode;
  /** Classes for the column holding the header and children (gap, padding overrides). */
  readonly contentClassName?: string | undefined;
  readonly refreshControl?: ScrollViewProps["refreshControl"];
  /** Defaults to "handled", so a tap on a button works while the keyboard is up. */
  readonly keyboardShouldPersistTaps?: ScrollViewProps["keyboardShouldPersistTaps"];
  /**
   * Changes each time the person takes up the field that adds a line to the page's foot, and with each line
   * they add there: the page keeps its last line in sight, over the keyboard too. It stays put when it first
   * shows.
   */
  readonly followKey?: number | undefined;
  /**
   * The view round a form whose button stands on the page, not in the footer. While one of its boxes is being
   * typed in, the page shows the form down to that button above the phone's keyboard, as far as there is room.
   */
  readonly formRef?: FormRef | undefined;
  readonly className?: string;
  readonly testID?: string | undefined;
}

type StageProps = Pick<
  ScreenProps,
  | "children"
  | "scroll"
  | "width"
  | "edges"
  | "header"
  | "tabBar"
  | "contentClassName"
  | "refreshControl"
  | "keyboardShouldPersistTaps"
  | "followKey"
  | "formRef"
  | "testID"
> & {
  readonly insets: EdgeInsets;
  readonly hasFooter: boolean;
  /** iOS insets the scroll view for the keyboard itself (see `keyboardAvoidance`). */
  readonly adjustKeyboardInsets: boolean;
};

export interface KeyboardAvoidance {
  /** How the KeyboardAvoidingView around the stage and the footer makes room for the keyboard. */
  readonly behavior: "padding";
  /** Whether it does: not where iOS insets the scroll view instead, nor on the web. */
  readonly enabled: boolean;
  /** iOS insets a footer-less scroll view and scrolls a box of one line into view. */
  readonly adjustScrollInsets: boolean;
}

/**
 * How a screen keeps its inputs and its footer clear of the keyboard. A scrolling screen without a
 * footer lets iOS inset the scroll view. Otherwise (a sticky footer, a screen that does not scroll, or
 * Android, whose edge-to-edge window no longer resizes for the keyboard) a KeyboardAvoidingView lifts the
 * stage and the footer above it. Never both, or iOS would make room twice. The browser handles its own
 * keyboard. This makes the room; `useTypedFieldInView` scrolls a box of several lines into it.
 *
 * It lifts them with padding on Android as well. React Native also offers "height", but that switches off
 * `flex`, and the `flex-1` of a class is a grow and a basis: the height was ignored, and the keyboard
 * covered the footer.
 */
export function keyboardAvoidance(
  os: PlatformOSType,
  scroll: boolean,
  hasFooter: boolean,
): KeyboardAvoidance {
  const adjustScrollInsets = os === "ios" && scroll && !hasFooter;
  return {
    behavior: "padding",
    enabled: os !== "web" && !adjustScrollInsets,
    adjustScrollInsets,
  };
}

const isPresent = (node: ReactNode) =>
  node !== undefined && node !== null && node !== false && node !== "";

/** The body with the column of header and children, and the docked tab bar over it. */
function ScreenStage({
  children,
  scroll = true,
  width = "full",
  edges = "inset",
  header,
  tabBar,
  contentClassName,
  keyboardShouldPersistTaps = "handled",
  followKey,
  formRef,
  testID,
  insets,
  hasFooter,
  adjustKeyboardInsets,
  ...scrollProps
}: StageProps) {
  const frame = useScreenFrame();
  const room = isPresent(tabBar) ? "tabBar" : "none";
  return (
    <View className="flex-1">
      <ScreenBody
        scroll={scroll}
        insets={insets}
        edges={edges}
        insetBelow={hasFooter || edges === "bleed" ? 0 : insets.bottom}
        testID={testID}
        refreshControl={scrollProps.refreshControl}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        automaticallyAdjustKeyboardInsets={adjustKeyboardInsets}
        followKey={followKey}
        formRef={formRef}
      >
        <View
          className={cn(screenContentStyles({ width, frame, room, scroll }), contentClassName)}
          testID={part(testID, "content")}
        >
          {header}
          {children}
        </View>
      </ScreenBody>
      {/* Last, so it draws over the content: the TabBar docks itself (absolute, safe-area aware). */}
      {room === "tabBar" ? tabBar : null}
    </View>
  );
}

interface FooterProps {
  readonly children: ReactNode;
  readonly tone: ScreenFooterTone | undefined;
  readonly width: ScreenWidth;
  readonly insets: EdgeInsets;
  readonly testID: string | undefined;
}

function ScreenFooter({ children, tone, width, insets, testID }: FooterProps) {
  const frame = useScreenFrame();
  const { bottom, left, right } = insets;
  return (
    <View className={screenFooterStyles({ tone })} testID={testID}>
      {/* The device's insets: the bar runs to the edges, its content stays clear of them. */}
      <View style={{ paddingBottom: bottom, paddingLeft: left, paddingRight: right }}>
        <View className={screenFooterContentStyles({ width, frame, insetBelow: bottom > 0 })}>
          {children}
        </View>
      </View>
    </View>
  );
}

type KeyboardAreaProps = Omit<StageProps, "adjustKeyboardInsets"> &
  Pick<FooterProps, "tone"> & { readonly footer: ReactNode };

/** The stage and the footer, kept clear of the keyboard one way per platform (`keyboardAvoidance`). */
function ScreenKeyboardArea({ footer, tone, ...stage }: KeyboardAreaProps) {
  const keyboard = keyboardAvoidance(Platform.OS, stage.scroll !== false, stage.hasFooter);
  return (
    <KeyboardAvoidingView
      behavior={keyboard.behavior}
      enabled={keyboard.enabled}
      className="flex-1"
      testID={part(stage.testID, "keyboard")}
    >
      <ScreenStage {...stage} adjustKeyboardInsets={keyboard.adjustScrollInsets} />
      {stage.hasFooter ? (
        <ScreenFooter
          tone={tone}
          width={stage.width ?? "full"}
          insets={stage.insets}
          testID={part(stage.testID, "footer")}
        >
          {footer}
        </ScreenFooter>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/**
 * The scaffold every app screen stands on, instead of a hand-rolled ScrollView: the midnight canvas,
 * the top safe area, the 18px phone gutter (wider on a tablet and a desktop, by
 * `width` and the frame the app's chrome names), 16 between children, and room at the end for a
 * tab bar or a sticky footer. The keyboard never
 * covers the footer or the field being typed in (`keyboardAvoidance`), nor the button of a form that is
 * named (`formRef`). No navigation: the app passes the header, the bar and the callbacks in.
 *
 *   <Screen header={<ScreenHeader title="Find your venue" />} tabBar={<TabBar … />}>
 *     <Card>…</Card>
 *   </Screen>
 *   <Screen footer={<Row justify="between">…<Button>Check availability</Button></Row>}>…</Screen>
 *   <Screen scroll={false} width="content">…</Screen>
 *   <Screen edges="bleed" contentClassName="gap-0 p-0"><Artwork name="fort" … />…</Screen>
 *   <Screen width="wide" header={<ScreenHeader size="display" title="Side by side" />}>…</Screen>
 */
export function Screen({
  children,
  scroll,
  width = "full",
  edges,
  header,
  footer,
  footerTone,
  tabBar,
  contentClassName,
  refreshControl,
  keyboardShouldPersistTaps,
  followKey,
  formRef,
  className,
  testID,
  ...rest
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const hasFooter = isPresent(footer);
  const stage = {
    scroll,
    width,
    edges,
    header,
    tabBar,
    contentClassName,
    testID,
    insets,
    hasFooter,
  };
  return (
    <View className={cn(screenStyles(), className)} testID={testID} {...rest}>
      <ScreenKeyboardArea
        {...stage}
        footer={footer}
        tone={footerTone}
        refreshControl={refreshControl}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        followKey={followKey}
        formRef={formRef}
      >
        {children}
      </ScreenKeyboardArea>
    </View>
  );
}
