import type { ViewProps } from "react-native";

import type { PageHref } from "../link/page-press";
import type {
  SegmentedControlShare,
  SegmentedControlSize,
  SegmentedControlVariant,
} from "./segmented-control.styles";

export interface SegmentedControlOption {
  /** Unique within the control; reported by `onChange`. */
  readonly value: string;
  readonly label: string;
  /** A count after the label: "Waiting, 4". */
  readonly badge?: number | string | undefined;
  readonly disabled?: boolean | undefined;
  /** Where the segment is a page of its own (`variant="nav"`): its address, a real link in a browser. */
  readonly href?: PageHref | undefined;
}

export interface SegmentedControlProps extends Omit<ViewProps, "children"> {
  readonly options: ReadonlyArray<SegmentedControlOption>;
  /** The selected option's value. */
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** The selected segment was pressed again: a page further in goes back to its tab's own with it. */
  readonly onReselect?: (() => void) | undefined;
  /** `sm` tightens the padding; both keep a 44px target. */
  readonly size?: SegmentedControlSize | undefined;
  /**
   * `pill` (default) on one track. `tabs`: separate pills, for a record's sections. `nav`: the pages of
   * an area, where only the page you are on has a fill.
   */
  readonly variant?: SegmentedControlVariant | undefined;
  /** Scrolls sideways inside a full-width track when the segments do not fit (the hotel page tabs). */
  readonly scrollable?: boolean | undefined;
  /** Spans the width and shares it equally between the segments (W6, P7). */
  readonly fullWidth?: boolean | undefined;
  /** With `fullWidth`: `equal` (default), or `by-label` where one name is much longer than the others. */
  readonly share?: SegmentedControlShare | undefined;
  /** Names the group for screen readers ("Hotel sections"). */
  readonly accessibilityLabel: string;
  readonly className?: string;
}

/** What the static and the scrolling track take from the control, its defaults filled in. */
export interface SegmentedTrackProps extends Omit<
  SegmentedControlProps,
  "size" | "variant" | "scrollable" | "fullWidth" | "share"
> {
  readonly size: SegmentedControlSize;
  readonly variant: SegmentedControlVariant;
  readonly fullWidth: boolean;
  readonly share?: SegmentedControlShare | undefined;
}
