import { useRouter } from "expo-router";

import type { HotelCompareItem, HotelEnquiryClientView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { isWaitingOnClient } from "../portal/next-step";
import { savedStatus } from "../portal/saved-status.format";

export interface CompareActionProps {
  readonly item: Pick<HotelCompareItem, "id" | "name">;
  /** The client's latest enquiry to this hotel, if there is one. */
  readonly enquiry: HotelEnquiryClientView | undefined;
  /** The shorter words, for a third of a phone's width. */
  readonly short: boolean;
}

const ASKED: readonly HotelEnquiryClientView["status"][] = ["submitted", "awaiting_hotel"];

/** Where the enquiry stands, in a button's words. */
function actionWords(enquiry: HotelEnquiryClientView, isProposal: boolean, short: boolean): string {
  if (isProposal) return short ? "See proposal" : "See the proposal";
  return ASKED.includes(enquiry.status) ? "Asked" : savedStatus(enquiry, new Date()).chip.label;
}

/** The next thing to do about one of the hotels side by side: read its proposal, follow the enquiry, or ask. */
export function CompareAction({ item, enquiry, short }: CompareActionProps) {
  const router = useRouter();
  const size = short ? "sm" : "md";
  const className = short ? "flex-1 px-2" : "self-stretch px-3";
  const testID = `compare-action-${item.id}`;
  if (enquiry && enquiry.status !== "closed") {
    const isProposal = isWaitingOnClient(enquiry);
    const words = actionWords(enquiry, isProposal, short);
    return (
      <Button
        variant={isProposal ? "primary" : "secondary"}
        size={size}
        accessibilityLabel={`${words}, ${item.name}`}
        onPress={() => router.push(`/portal/requests/${enquiry.id}`)}
        className={className}
        testID={testID}
      >
        {words}
      </Button>
    );
  }
  const words = short ? "Check dates" : "Ask AMPM to check";
  return (
    <Button
      variant="secondary"
      size={size}
      accessibilityLabel={`${words}, ${item.name}`}
      onPress={() => router.push(`/portal/requests/new?hotelId=${item.id}`)}
      className={className}
      testID={testID}
    >
      {words}
    </Button>
  );
}
