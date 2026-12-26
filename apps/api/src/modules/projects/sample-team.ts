import type { TeamMemberRow } from "./wedding-team.repository.js";

/** One invented person at AMPM, by the keys of the roles they would hold. */
const person = (last: number, name: string, roleKey: string, isLead = false): TeamMemberRow => {
  const id = `0192f3a0-7d3e-7b1a-9c2f-00000000053${last}`;
  const roles = { roleNames: [], roleKeys: [roleKey] };
  return { id, membershipId: id, name, isLead, ...roles, canReadIdentity: false };
};

/**
 * Who answers for the sample wedding's invented family where an answer names somebody (D-333). Not the demo's own login,
 * which wrote it: its reader would be told that the answers are theirs (D-337).
 */
export const SAMPLE_DECIDER = { id: "0192f3a0-7d3e-7b1a-9c2f-000000000541", name: "Riya" } as const;

/** Who runs the sample wedding, and shows its family the menus (D-380). */
export const SAMPLE_LEAD = person(1, "Ritu Kapoor", "project_manager", true);

/** Who shows the sample wedding's family its designs (D-337). */
export const SAMPLE_DESIGNER = person(2, "Ishaan Sethi", "creative");

/**
 * Who runs the sample wedding a demo prospect looks around (D-316): the names of the design boards. They are
 * written here and are not users, so nobody can sign in as one, be given their work, or find them in a list.
 */
export const SAMPLE_TEAM: readonly TeamMemberRow[] = [
  SAMPLE_LEAD,
  SAMPLE_DESIGNER,
  person(3, "Dev Rao", "vendor_coordinator"),
  person(4, "Zoya Khan", "hospitality"),
];
