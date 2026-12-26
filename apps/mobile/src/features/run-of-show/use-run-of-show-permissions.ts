import { isFeatureOn, useMe } from "@ampm/api-client";
import { WEDDING_DAY_FEATURE, WEDDINGS_FEATURE, type WeddingProjectStaffView } from "@ampm/core";
import { can } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

const CUES = "functions.run_show_items";
/** A Vendor Coordinator's right covers the moments that stand for a vendor, and no others. */
const VENDOR_CUES = ["vendor_cues"] as const;

export interface RunOfShowPermissions {
  /** Whether the wedding has a run of show for them. */
  readonly canOpen: boolean;
  /** Write the sheet: add a moment, move the times, send it to the crew. */
  readonly canWrite: boolean;
  /** Change a moment they see. */
  readonly canChange: boolean;
  /** Say where a moment is on the night: whoever may change it, and whoever calls it. */
  readonly canMove: (isTheirs: boolean) => boolean;
  /** Take a moment off; whoever may not skips it on the night. */
  readonly canRemove: boolean;
  /** They are given the moments of vendors only. */
  readonly isVendorsOnly: boolean;
}

/**
 * What the person may do with a wedding's run of show (permission-matrix §5.6, note 41). There is none while the wedding
 * day is switched off, and nothing changes on a finished wedding. The server decides.
 *
 *   const { canWrite, canChange } = useRunOfShowPermissions(wedding);
 */
export function useRunOfShowPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status" | "projectLead">,
): RunOfShowPermissions {
  const me = useMe().data;
  const principal = useWeddingPrincipal()(wedding);
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE) && isFeatureOn(me, WEDDING_DAY_FEATURE);
  const may = (action: string, fields?: typeof VENDOR_CUES): boolean =>
    isOn &&
    principal !== null &&
    can(principal, `${CUES}.${action}`, { projectId: wedding.id, fields });
  const isOpen = wedding.status !== "closed";
  const canOpen = may("read", VENDOR_CUES);
  const canChange = isOpen && may("update", VENDOR_CUES);
  return {
    canOpen,
    canWrite: isOpen && may("create"),
    canChange,
    canMove: (isTheirs) => canChange || (isOpen && canOpen && isTheirs),
    canRemove: isOpen && may("delete"),
    isVendorsOnly: canOpen && !may("read"),
  };
}
