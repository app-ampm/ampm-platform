import type { Href } from "expo-router";

/** Where one report stands on the page of all of them, whether it is drawn there or is a row among the others. */
export interface ReportState {
  /** The report's own name, which stands there while there is no finding. */
  readonly title: string;
  /** What stands there with nothing in it, without its full stop. */
  readonly none: string;
  readonly href: Href;
  /** What went wrong, when it could not be read. */
  readonly error: Error | null;
  readonly onRetry: () => void;
  readonly isLoading: boolean;
  readonly isEmpty: boolean;
  /** The part or the row; the way to the whole report is `report-open-…`. */
  readonly testID: string;
}
