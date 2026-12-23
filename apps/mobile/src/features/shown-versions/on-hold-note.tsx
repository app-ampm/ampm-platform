import type { WeddingProjectStaffView } from "@ampm/core";
import { Callout } from "@ampm/ui";

export interface OnHoldNoteProps {
  readonly wedding: Pick<WeddingProjectStaffView, "status">;
  /** What the page has of the wedding: "designs". */
  readonly what: string;
}

/**
 * On a wedding on hold, to whoever works on what the family is shown: that work goes on, and sharing waits.
 *
 *   {canAdd ? <OnHoldNote wedding={wedding} what="designs" /> : null}
 */
export function OnHoldNote({ wedding, what }: OnHoldNoteProps) {
  if (wedding.status !== "on_hold") return null;
  return (
    <Callout kind="info" title="The wedding is on hold">
      {`You can work on its ${what}. Nothing goes to the family until it goes on.`}
    </Callout>
  );
}
