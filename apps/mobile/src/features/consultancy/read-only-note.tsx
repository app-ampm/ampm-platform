import { usePortalPlan } from "@ampm/api-client";
import { Callout } from "@ampm/ui";

import { useAreaNavigation } from "@/navigation/use-area-navigation";

import type { WeddingStop } from "../own-weddings/wedding-stop";
import { WeddingStopNote } from "../own-weddings/wedding-stop-note";
import { readOnlyNotice } from "../portal/plan-status.format";
import { useIsReadOnly } from "./use-is-read-only";

export interface ReadOnlyNoteProps {
  /** The wedding's own reason (`useWeddingStops`), which comes before the plan's: a renewal would not lift it. */
  readonly stop: WeddingStop | null;
}

/**
 * Over a page that a client can read but not change: why. Their wedding on hold says so in AMPM's words;
 * otherwise it is the plan, in the plan's words, with the way to renew it on their home, which has the
 * plans. Nothing while they may change it, or before the plan is known.
 *
 *   <ReadOnlyNote stop={useWeddingStops()(enquiry.projectId)} />
 */
export function ReadOnlyNote({ stop }: ReadOnlyNoteProps) {
  const isReadOnly = useIsReadOnly() && stop === null;
  const plan = usePortalPlan({ enabled: isReadOnly });
  const { link } = useAreaNavigation();
  if (stop) return <WeddingStopNote stop={stop} />;
  if (!isReadOnly || plan.isPending) return null;
  const { title, body, renew } = readOnlyNotice(plan.data?.current);
  const action = renew ? { label: renew, ...link("/portal") } : undefined;
  return (
    // Never the ivory look: the page's one ivory card is the enquiry's own.
    <Callout kind="awaiting-confirmation" title={title} action={action} testID="read-only-note">
      {body}
    </Callout>
  );
}
