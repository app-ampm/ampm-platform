import { useWeddingApprovalStanding, useApprovals } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";
import { stillToSettle } from "@/features/weddings/still-to-settle";
import type { WeddingVerb } from "@/features/weddings/wedding-moves";
import { weddingApprovalsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { ReadyBand } from "./ready-band";
import { longestWait, withFamilyTitle } from "./tracker.format";
import { useApprovalPermissions } from "./use-approval-permissions";

export interface WithFamilyBandProps {
  readonly wedding: WeddingProjectStaffView;
  readonly onMove: (verb: WeddingVerb) => void;
}

function OpenBand({ wedding, onMove }: WithFamilyBandProps) {
  const link = usePageLink();
  const standing = useWeddingApprovalStanding(wedding.id).data;
  const waiting = useApprovals({ state: "waiting", projectId: wedding.id }).items;
  if (!standing) return null;
  if (standing.counts.waiting === 0) {
    return <ReadyBand wedding={wedding} standing={standing} onMove={onMove} />;
  }
  return (
    <ActionBanner
      icon="alert-circle"
      title={withFamilyTitle(standing.counts.waiting)}
      action={
        <Button variant="ink" {...link(weddingApprovalsHref(wedding.id))} testID="wedding-to-chase">
          See approvals
        </Button>
      }
      testID="wedding-with-family"
    >
      {longestWait(waiting, new Date()) ?? undefined}
    </ActionBanner>
  );
}

/**
 * The gold band on a wedding's own page (Admin-Wedding): how many decisions are with the family and which has
 * waited longest, or that the wedding can start getting ready. The page has one band, so this one gives way
 * to what is still to settle and to a hold, and shows to those who may read approvals.
 *
 *   <WithFamilyBand wedding={wedding} onMove={setVerb} />
 */
export function WithFamilyBand(props: WithFamilyBandProps) {
  const { wedding } = props;
  const { canOpen } = useApprovalPermissions(wedding);
  const isDone = wedding.status === "closed" || wedding.hold !== null;
  if (!canOpen || isDone || stillToSettle(wedding)) return null;
  return <OpenBand {...props} />;
}
