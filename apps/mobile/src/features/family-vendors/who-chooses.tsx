import { hasSampleWedding, useMe } from "@ampm/api-client";
import { Callout } from "@ampm/ui";

import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";

import type { FamilyWork } from "./family-works";

export interface WhoChoosesProps {
  readonly projectId: string;
  readonly work: Pick<FamilyWork, "open">;
}

/**
 * Where the buttons would be, for a reader who can't choose: that somebody else of the family does, or that a demo's
 * sample wedding takes no answers. Nothing on a wedding that is on hold, which says so over the page.
 *
 *   <WhoChooses projectId={wedding.id} work={work} />
 */
export function WhoChooses({ projectId, work: { open } }: WhoChoosesProps) {
  const isSample = hasSampleWedding(useMe().data);
  const stop = useWeddingStops()(projectId);
  if (stop || open.length === 0 || open.some(({ option }) => option.canDecide)) return null;
  if (isSample)
    return (
      <Callout kind="info" title="Here you’d choose" testID="vendors-sample">
        On your own wedding you shortlist, compare and choose from this page.
      </Callout>
    );
  return (
    <Callout kind="awaiting-confirmation" title="Somebody else chooses" testID="vendors-others">
      You can look at everyone here and ask us about them. Whoever decides for your wedding chooses.
    </Callout>
  );
}
