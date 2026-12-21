import { variants, type VariantProps } from "../../lib/variants";

/** The canvas: midnight under everything, the content on top. */
export const screenStyles = variants("flex flex-1 flex-col bg-surface");

/** The phone gutter (18), 32 on a tablet, 40 on a desktop: phone layouts and centred reading columns. */
const COLUMN_GUTTERS = "px-4.5 md:px-8 lg:px-10";

const WIDTH = {
  // Phone layouts and edge-to-edge pages.
  full: COLUMN_GUTTERS,
  // A form or a single reading column on a desktop: one centred 768 column.
  content: `max-w-3xl self-center ${COLUMN_GUTTERS}`,
  // A page as wide as its board: its gutters come from the frame around it.
  wide: "px-4.5",
  // A list beside a record (the chat, the inbox): the same gutters, closer to the navigation.
  split: "px-4.5",
} as const;

const FRAME = { none: "", topNav: "", rail: "" } as const;

/**
 * The column that holds the header and the children: 16 between children, 16 at the top and 40 at the
 * bottom on a phone, or room for the docked tab bar (96: the 70 bar and air above it; the home indicator's
 * inset comes on top), which phones alone draw. `wide` and `split` pages take the boards' gutters from
 * their frame (`ScreenFrameProvider`):
 * - the portal's top navigation, or none: the 1440 frame, centred on wider windows, 32 at the sides from
 *   768 and 40 from 1024, lined up with the bar;
 * - beside the staff menu: the page fills the window, 24 round it and 32 from 1024, 30 at the top.
 * Without scrolling it fills the screen.
 */
export const screenContentStyles = variants("flex w-full flex-col gap-4 pt-4 md:gap-5", {
  variants: {
    width: WIDTH,
    frame: FRAME,
    room: { none: "pb-10", tabBar: "pb-24 md:pb-10" },
    scroll: { true: "", false: "flex-1" },
  },
  compoundVariants: [
    {
      width: ["wide", "split"],
      frame: ["none", "topNav"],
      class: "max-w-frame self-center md:px-8 lg:px-10",
    },
    { width: ["wide", "split"], frame: "topNav", class: "md:pt-2" },
    { width: ["wide", "split"], frame: "rail", class: "md:px-6 md:pt-7.5 lg:px-8" },
  ],
  defaultVariants: { width: "full", frame: "none", room: "none", scroll: true },
});

export type ScreenContentStyleProps = VariantProps<typeof screenContentStyles>;
export type ScreenWidth = NonNullable<ScreenContentStyleProps["width"]>;

/**
 * The sticky footer along the bottom edge, under a rule: the canvas, or cream below a paper page. `paper`
 * is a card of its own that rises over the night, where the person writes (Team-Chat).
 */
export const screenFooterStyles = variants("border-t border-subtle", {
  variants: {
    tone: {
      night: "bg-surface",
      cream: "on-paper bg-surface-elevated",
      paper: "on-paper rounded-t-2xl border-t-0 bg-surface",
    },
  },
  defaultVariants: { tone: "night" },
});

export type ScreenFooterTone = NonNullable<VariantProps<typeof screenFooterStyles>["tone"]>;

/** The footer's content keeps the screen's gutters and column; the home indicator adds its own room. */
export const screenFooterContentStyles = variants("flex w-full pt-4", {
  variants: {
    width: WIDTH,
    frame: FRAME,
    insetBelow: { true: "", false: "pb-4" },
  },
  compoundVariants: [
    {
      width: ["wide", "split"],
      frame: ["none", "topNav"],
      class: "max-w-frame self-center md:px-8 lg:px-10",
    },
    { width: ["wide", "split"], frame: "rail", class: "md:px-6 lg:px-8" },
  ],
  defaultVariants: { width: "full", frame: "none", insetBelow: false },
});

export type ScreenEdges = "inset" | "bleed";
