import { openKeys, type WeddingApprovalStanding, type WeddingProjectStaffView } from "@ampm/core";
import { Button, Callout } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";
import { useWeddingPermissions } from "@/features/weddings/use-wedding-permissions";
import type { WeddingVerb } from "@/features/weddings/wedding-moves";

import { openKeysLine } from "./tracker.format";

export interface ReadyBandProps {
  readonly wedding: WeddingProjectStaffView;
  readonly standing: WeddingApprovalStanding;
  readonly onMove: (verb: WeddingVerb) => void;
}

/**
 * Whether a wedding that is with the client may move on to getting ready (matrix §7, D-318): the gold band
 * with the way on once its key approvals are in, or what is still to come. Nothing at any other time.
 *
 *   <ReadyBand wedding={wedding} standing={standing} onMove={setVerb} />
 */
export function ReadyBand({ wedding, standing, onMove }: ReadyBandProps) {
  const canMove = useWeddingPermissions().movesOf(wedding).includes("get-ready");
  if (wedding.status !== "approvals") return null;
  const open = openKeys(standing);
  if (open.length > 0) {
    return (
      <Callout kind="awaiting-confirmation" title="It can’t start getting ready yet">
        {openKeysLine(open)}
      </Callout>
    );
  }
  const isAgreed = standing.keys.some(({ state }) => state === "approved");
  return (
    <ActionBanner
      icon="check-circle"
      title="This wedding can start getting ready"
      action={
        canMove ? (
          <Button variant="ink" onPress={() => onMove("get-ready")} testID="wedding-get-ready">
            Start getting ready
          </Button>
        ) : undefined
      }
      testID="wedding-can-get-ready"
    >
      {isAgreed
        ? "The family has said yes to what it depends on."
        : "Nothing the family still has to decide holds it back."}
    </ActionBanner>
  );
}
