import { variants, type VariantProps } from "../../lib/variants";
import { focusRingStyles, groupFocusRingStyles } from "../../lib/surface-styles";
import { textStyles } from "../text/text.styles";

const TRACK_FRAME = "rounded-md border border-track-active bg-transparent";
const TRACK_LAYOUT = "flex flex-row gap-1 p-1";
/** Tabs have no track: words on the page or the card, over a rule that runs from edge to edge (APortal's pages). */
const TABS_GAP = "gap-5 md:gap-6 lg:gap-8";
const TABS_LAYOUT = ["flex flex-row border-b border-subtle", TABS_GAP];
/** An area's pages: only the page you are on has a fill, so the pills stand 2 apart. */
const NAV_LAYOUT = "flex flex-row gap-0.5";

/**
 * The track: a line round the choices, 4 inside, segments 4 apart. It hugs its
 * segments, or spans the width with `fullWidth` and shares it equally between them.
 *
 *   <div role="tablist" className={segmentedTrackStyles({ fullWidth: true })}>
 *     <button role="tab" aria-selected className={segmentStyles({ selected: true, fullWidth: true })}>
 *       <span className={segmentLabelStyles({ state: "selected" })}>Request a demo</span>
 *     </button>
 *   </div>
 */
export const segmentedTrackStyles = variants("", {
  variants: {
    variant: { pill: [TRACK_FRAME, TRACK_LAYOUT], tabs: TABS_LAYOUT, nav: NAV_LAYOUT },
    fullWidth: { true: "self-stretch", false: "self-start" },
  },
  compoundVariants: [{ variant: "tabs", className: "self-stretch" }],
  defaultVariants: { variant: "pill", fullWidth: false },
});

/**
 * Around the scrollable strip (the hotel page tabs): it spans the width, or shrinks to the room its
 * neighbours leave, and its arrows stand on it.
 */
export const segmentedScrollFrameStyles = variants("relative shrink self-stretch", {
  variants: { variant: { pill: "", tabs: "border-b border-subtle", nav: "" } },
  defaultVariants: { variant: "pill" },
});

/**
 * The scrollable strip: segments scroll inside the track. Only a phone's build clips it to its round
 * ends: in a browser `overflow-hidden` would replace the scroll view's own sideways scrolling, which
 * clips to the same round ends by itself.
 */
export const segmentedScrollStyles = variants("native:overflow-hidden grow-0", {
  variants: {
    variant: { pill: TRACK_FRAME, tabs: "", nav: "" },
  },
  defaultVariants: { variant: "pill" },
});

/**
 * Where a strip's arrow stands: over the strip, at the end that hides segments, on a base in the colour
 * behind the segments. The base is round where segments run under it and, for a strip without a track,
 * square at the strip's end, so no corner of a tab shows beside the arrow.
 */
export const stripArrowStyles = variants("absolute inset-y-0", {
  variants: {
    side: { start: "left-0 flex-row-reverse", end: "right-0 flex-row" },
  },
});
/** The arrow's own ground, over what scrolls under it. */
export const stripArrowGroundStyles = variants("justify-center p-px", {
  variants: {
    variant: { pill: "rounded-md bg-track", tabs: "bg-surface", nav: "bg-surface" },
  },
  defaultVariants: { variant: "pill" },
});
/** Solid, so the segments passing under it do not show through. */
export const stripArrowButtonStyles = "bg-surface-elevated";

/**
 * The strip's scrolling content. It keeps the track's 4 around the segments, except that a small
 * strip takes 6 above and below: a scroll view clips at its edges, and a small segment's 44px target
 * reaches 6 past its pill.
 */
export const segmentedScrollContentStyles = variants("flex flex-row", {
  variants: {
    size: { sm: "px-1 py-1.5", md: "p-1" },
    variant: { pill: "", tabs: "p-0", nav: "px-0" },
  },
  defaultVariants: { size: "md", variant: "pill" },
});

/**
 * In the app, the segments and the sliding pill share a row with no padding of its own, so where a
 * segment is measured is where the pill goes. The row fills the width of a full-width track, and only of that: a row
 * that may grow makes a phone or tablet stretch the track round it to all the room there is.
 */
export const segmentedRowStyles = variants("relative flex flex-row", {
  variants: {
    variant: { pill: "gap-1", tabs: TABS_GAP, nav: "gap-0.5" },
    fullWidth: { true: "grow", false: "" },
  },
  defaultVariants: { variant: "pill", fullWidth: false },
});

/**
 * The selection mark that slides to the next selection: the pill behind the selected segment, brown on
 * the page and obsidian on ivory, or behind the selected tab, ivory on the page and obsidian on ivory.
 */
export const segmentIndicatorStyles = variants("absolute inset-y-0 left-0 rounded-sm", {
  variants: {
    variant: {
      pill: "bg-track-active",
      // A record's sections and an area's pages: words with a gold line under the open one.
      tabs: "rounded-none border-b-2 border-brand",
      nav: "rounded-none border-b-2 border-brand",
    },
  },
  defaultVariants: { variant: "pill" },
});

/**
 * A segment: a pill with the active fill when selected, a tint on hover (web) or press when not, and
 * the ring on keyboard focus (web). The pill is 44 tall on a track, 46 as a tab, and 36 for `sm`.
 *
 * The website's segment is one element: the pill is the button, with its own hover, press and focus.
 * In the app the pill sits inside its 44px target (`segmentTargetStyles`), which takes focus, hover and
 * press (`nested`), and the sliding pill paints the selected segment once it is measured (`indicator`).
 */
export const segmentStyles = variants(
  "flex min-w-touch flex-row items-center justify-center rounded-sm bg-transparent",
  {
    variants: {
      size: { sm: "min-h-9 px-3 py-1", md: "min-h-touch px-4 py-2 md:px-5" },
      variant: { pill: "", tabs: "", nav: "" },
      selected: { true: "", false: "" },
      indicator: { true: "", false: "" },
      disabled: { true: "web:cursor-not-allowed", false: "web:cursor-pointer" },
      fullWidth: { true: "flex-1", false: "" },
      nested: { true: groupFocusRingStyles, false: focusRingStyles },
    },
    compoundVariants: [
      { variant: "pill", selected: true, indicator: false, className: "bg-track-active" },
      { variant: ["tabs", "nav"], className: "rounded-none" },
      {
        variant: ["tabs", "nav"],
        selected: true,
        indicator: false,
        className: "border-b-2 border-brand",
      },
      { variant: "nav", size: "md", className: "min-h-11.5 md:px-4.5" },
      // The line under the open one is as long as its word.
      { variant: "tabs", className: "min-h-13 px-0 md:px-0" },
      // Sharing a phone's width or a side panel's, the words need the room more than the ends do.
      { variant: "pill", fullWidth: true, size: "md", className: "px-2 md:px-2" },
      // Inside its target it is the target that takes the share.
      { fullWidth: true, nested: true, className: "flex-none" },
      {
        selected: false,
        disabled: false,
        nested: false,
        className: "active:bg-primary/8 web:hover:bg-primary/8",
      },
      {
        selected: false,
        disabled: false,
        nested: true,
        className: "group-active:bg-primary/8 web:group-hover:bg-primary/8",
      },
      {
        variant: "tabs",
        className:
          "active:bg-transparent group-active:bg-transparent web:hover:bg-transparent web:group-hover:bg-transparent",
      },
    ],
    defaultVariants: {
      size: "md",
      variant: "pill",
      selected: false,
      indicator: false,
      disabled: false,
      fullWidth: false,
      nested: false,
    },
  },
);

/**
 * The pressable around a segment's pill in the app: at least 44 tall, while the negative margins keep
 * the row as tall as the pills, so the track keeps its 4 around them. It takes keyboard focus as the
 * `group` the pill shows the ring for.
 */
export const segmentTargetStyles = variants("group flex web:outline-none", {
  variants: {
    size: { sm: "-my-1 py-1", md: "" },
    disabled: { true: "web:cursor-not-allowed", false: "web:cursor-pointer" },
    fullWidth: { true: "flex-1", false: "" },
  },
  defaultVariants: { size: "md", disabled: false, fullWidth: false },
});

/** The label: the active fill's ink on the selected segment, plain beside it, muted when disabled. */
export const segmentLabelStyles = variants(
  textStyles({ variant: "label", tone: "inherit", align: "center" }),
  {
    variants: {
      size: { sm: "text-sm lg:text-sm", md: "text-sm lg:text-sm" },
      state: { selected: "", default: "text-primary", disabled: "text-muted" },
      variant: { pill: "", tabs: "", nav: "" },
    },
    compoundVariants: [
      { variant: "pill", state: "selected", className: "text-track-active-ink" },
      { variant: ["tabs", "nav"], state: "selected", className: "text-primary" },
      { variant: ["tabs", "nav"], state: "default", className: "text-body" },
    ],
    defaultVariants: { size: "md", state: "default", variant: "pill" },
  },
);

export type SegmentStyleProps = VariantProps<typeof segmentStyles>;
export type SegmentedControlSize = NonNullable<SegmentStyleProps["size"]>;
/** `pill` (default) on a shared track, `tabs` as separate pills over a record's sections, `nav` over an area's pages. */
export type SegmentedControlVariant = NonNullable<SegmentStyleProps["variant"]>;
export type SegmentLabelState = NonNullable<VariantProps<typeof segmentLabelStyles>["state"]>;
