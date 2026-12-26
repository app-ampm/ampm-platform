import { isFeatureOn, useMe } from "@ampm/api-client";
import { WEDDING_DAY_FEATURE, type WeddingProjectStaffView } from "@ampm/core";

import { useWeddingPermissions } from "@/features/weddings/use-wedding-permissions";

/** Whether somebody runs the wedding, and so reads what phones sent of it that wasn't taken (permission-matrix, note 44). */
export function useReadsClashes(wedding: Pick<WeddingProjectStaffView, "id" | "projectLead">) {
  const { isOff, canEdit } = useWeddingPermissions();
  const me = useMe().data;
  return !isOff && isFeatureOn(me, WEDDING_DAY_FEATURE) && canEdit(wedding);
}
