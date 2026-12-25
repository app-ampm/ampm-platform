import { useStaffAccess } from "@ampm/api-client";

/** The records an enquiry keeps: its proposals, and those under Booking. */
type RecordResource =
  | "consultancy.proposals"
  | "crm.service_agreements"
  | "consultancy.site_visits"
  | "consultancy.booking_milestones";

/** Whose records they are: a hotel's, on which the Hotel team works, or a service of another kind. */
type RecordSubject = "hotel" | "service";

export interface RecordAccess {
  /** Add one. */
  readonly canCreate: boolean;
  /** Correct one, or move it on. */
  readonly canUpdate: boolean;
}

/**
 * What the reader may do with one kind of an enquiry's records, so a button the server would refuse is
 * never offered: Sales reads the visits the Hotel team plans, and Finance corrects a booking step's
 * amount but adds none.
 *
 *   const { canCreate, canUpdate } = useRecordAccess("consultancy.site_visits");
 */
export function useRecordAccess(
  resource: RecordResource,
  subject: RecordSubject = "hotel",
): RecordAccess {
  const access = useStaffAccess();
  const may = (action: "create" | "update"): boolean => {
    const key = `${resource}.${action}`;
    return subject === "hotel" ? access.holdsFor(key, { subjects: ["hotel"] }) : access.can(key);
  };
  return { canCreate: may("create"), canUpdate: may("update") };
}

export interface ProposalAccess extends RecordAccess {
  /** Send one to the client. */
  readonly canSend: boolean;
}

/**
 * What the reader may do with an enquiry's proposals: the Hotel team writes and sends them, a Project
 * Manager corrects a draft and sends it on their own weddings, and the rest read them. A new version of
 * one already sent is written, so it needs `canCreate`.
 *
 *   const { canCreate, canUpdate, canSend } = useProposalAccess();
 */
export function useProposalAccess(): ProposalAccess {
  const access = useStaffAccess();
  return {
    ...useRecordAccess("consultancy.proposals"),
    canSend: access.holds("consultancy.proposals.share"),
  };
}
