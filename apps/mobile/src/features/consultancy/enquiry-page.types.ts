import type { HotelEnquiryClientDetailView } from "@ampm/core";

import type { WeddingStop } from "@/features/own-weddings/wedding-stop";

/** What each of an enquiry's pages is given, whichever stage it is at. */
export interface EnquiryPageProps {
  readonly enquiry: HotelEnquiryClientDetailView;
  /** Opens the client's note to write; left out while it can only be read. */
  readonly onEditNote: (() => void) | undefined;
  /** It can be read, not changed: its wedding is on hold (D-307), or the plan it came with has ended (D-310). */
  readonly isReadOnly: boolean;
  /** The wedding's reason, where that is what stops it. */
  readonly stop: WeddingStop | null;
}
