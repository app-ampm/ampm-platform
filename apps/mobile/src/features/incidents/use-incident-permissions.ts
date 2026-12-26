import { isFeatureOn, useMe } from "@ampm/api-client";
import {
  WEDDING_DAY_FEATURE,
  WEDDINGS_FEATURE,
  type Incident,
  type IncidentStatus,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { can, canTransition } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

const INCIDENTS = "tasks.incidents";
const INCIDENT = "incident";

export interface IncidentPermissions {
  readonly canOpen: boolean;
  /** Report one, and write about any. */
  readonly canReport: boolean;
  /** Change what one says, give it to somebody, show it to the family. */
  readonly canRun: boolean;
  /** Whether it is theirs to say that one goes there. */
  readonly may: (incident: Pick<Incident, "status" | "holder">, to: IncidentStatus) => boolean;
  /** Whether they have it themselves. */
  readonly isMine: (incident: Pick<Incident, "holder">) => boolean;
  readonly isMe: (userId: string) => boolean;
}

const NONE: IncidentPermissions = {
  canOpen: false,
  canReport: false,
  canRun: false,
  may: () => false,
  isMine: () => false,
  isMe: () => false,
};

/**
 * What the person may do with a wedding's incidents (permission-matrix §5.13, §7, note 43). There are none while the
 * wedding day is switched off, and nothing changes on a finished wedding. The server decides.
 *
 *   const { canReport, canRun, may } = useIncidentPermissions(wedding);
 *   may(incident, "resolved") && <Button>Write what fixed it</Button>;
 */
export function useIncidentPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status" | "projectLead">,
): IncidentPermissions {
  const me = useMe().data;
  const principal = useWeddingPrincipal()(wedding);
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE) && isFeatureOn(me, WEDDING_DAY_FEATURE);
  if (!isOn || principal === null) return NONE;
  const projectId = wedding.id;
  const isOpen = wedding.status !== "closed";
  return {
    canOpen: can(principal, `${INCIDENTS}.read`, { projectId }),
    canReport: isOpen && can(principal, `${INCIDENTS}.create`, { projectId }),
    canRun: isOpen && can(principal, `${INCIDENTS}.update`, { projectId }),
    may: ({ status, holder }, to) => {
      const facts = { projectId, ...(holder?.userId ? { assigneeId: holder.userId } : {}) };
      return isOpen && canTransition(principal, INCIDENT, status, to, facts) !== null;
    },
    isMine: ({ holder }) => holder !== null && holder.userId === principal.userId,
    isMe: (userId) => userId === principal.userId,
  };
}
