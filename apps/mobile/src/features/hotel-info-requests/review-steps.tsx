import type { HotelInfoRequestStatus } from "@ampm/core";
import { Stepper, useLayoutAt } from "@ampm/ui";

import { reviewStep } from "./review-moves";

export interface ReviewStepsProps {
  readonly status: HotelInfoRequestStatus;
}

/**
 * How far a form is on its way into the hotels, as bars under the page's title (ARequestTeam). None for a form that was
 * turned down or stopped, which goes no further.
 *
 *   <ReviewSteps status={request.status} />
 */
export function ReviewSteps({ status }: ReviewStepsProps) {
  // On a phone the steps' names have no room in the bars; they are still read.
  const isWide = useLayoutAt("md");
  const current = reviewStep(status);
  if (current === null) return null;
  return (
    <Stepper
      orientation="bars"
      steps={[
        {
          key: "hotel",
          label: status === "changes_requested" ? "Changes asked" : "With the hotel",
        },
        { key: "to-read", label: "To read" },
        { key: "reading", label: "Being read" },
        { key: "in-list", label: "In the list" },
      ]}
      current={current}
      hasLabels={isWide}
      accessibilityLabel="How far the form is"
      testID="review-steps"
    />
  );
}
