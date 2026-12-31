import type { AnswerLook } from "@/features/approvals/answer-look";
import { SayNo } from "@/features/approvals/say-no";

import type { Offer } from "./family-works";
import { useVendorChoice } from "./use-vendor-choice";

/** What a no to a vendor does, and that it is final here. */
export const NO_TO_VENDOR = {
  description:
    "They leave your list, and any price of theirs with them. You can’t change your answer here afterwards.",
  whyPlaceholder: "e.g. We’d like somebody who works more quietly",
  isWhyOptional: true,
} as const;

export interface NotForUsProps {
  readonly projectId: string;
  readonly offer: Offer;
  /** In words alone unless it says otherwise. */
  readonly look?: AnswerLook | undefined;
}

/**
 * Saying no to one vendor, with why if they like (AVendors2).
 *
 *   <NotForUs projectId={wedding.id} offer={offer} />
 */
export function NotForUs({ projectId, offer, look = "stack" }: NotForUsProps) {
  const { decline, isDeclining } = useVendorChoice(projectId, offer);
  const { id, vendor } = offer.option;
  return (
    <SayNo
      recordId={id}
      label="Not for us"
      title={`Say no to ${vendor.name}?`}
      {...NO_TO_VENDOR}
      isSending={isDeclining}
      onSend={decline}
      look={look}
      testID="vendor"
    />
  );
}
