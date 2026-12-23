import { z } from "zod";

/* The two words every record that names a contract uses (D-324): the budget's lines do, and contracts do. */

/** Who the other side of a contract is (data-model §9). */
export const contractParty = z.enum(["client", "vendor", "hotel"]);
export type ContractParty = z.infer<typeof contractParty>;

/** Where a contract stands; who may move it is permission-matrix §7. */
export const contractStatus = z.enum([
  "draft",
  "sent",
  "signed",
  "active",
  "completed",
  "terminated",
]);
export type ContractStatus = z.infer<typeof contractStatus>;

/** The statuses in which the other side is bound by it. */
export const SIGNED_CONTRACT_STATUSES = ["signed", "active", "completed"] as const;

/**
 * Whether both sides have signed it and it has not been ended since.
 *
 * @example
 * isContractSigned("active"); // true
 */
export const isContractSigned = (status: ContractStatus): boolean =>
  SIGNED_CONTRACT_STATUSES.some((signed) => signed === status);
