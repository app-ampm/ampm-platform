import { WEDDING_FILE_TYPES, type WeddingFileType } from "@ampm/core";

import { contractReach } from "./contracts";
import { decide, type PolicyPrincipal } from "./engine";

/** What a member of staff does with a file kept with a wedding itself (permission-matrix §5.14, D-339). */
export type WeddingFileAction = "create" | "read" | "update" | "delete" | "share";

const FILES = "documents.documents_on_records_role";
const SHARE = "documents.set_client_visibility_on.share";
const GUESTS = "guests.family_groups_guests_standard.read";

/**
 * Whether what this kind of file says is theirs to read at all: the agreement with the client is for those who read
 * that contract, and a list of guests for those who read the guests.
 */
function readsWhatItSays(
  principal: PolicyPrincipal,
  type: WeddingFileType,
  projectId: string,
): boolean {
  if (type === "contract") return contractReach(principal, "read", projectId).includes("client");
  if (type === "guest_list") return decide(principal, GUESTS, { projectId }).allowed;
  return true;
}

/**
 * Whether this person may do this with a file kept with a wedding itself. One on a record of the wedding (an invoice, a
 * vendor's price) follows that record instead.
 *
 * @example
 * canWeddingFile(vendorCoordinator, "read", { projectId, type: "guest_list" }); // false
 */
export function canWeddingFile(
  principal: PolicyPrincipal,
  action: WeddingFileAction,
  { projectId, type }: { readonly projectId: string; readonly type: WeddingFileType },
): boolean {
  if (!readsWhatItSays(principal, type, projectId)) return false;
  if (action !== "share") return decide(principal, `${FILES}.${action}`, { projectId }).allowed;
  const subjects = type === "contract" ? (["client_contract"] as const) : [];
  return decide(principal, SHARE, { projectId, subjects }).allowed;
}

/**
 * The kinds of file this person may do this with, in the order they are offered.
 *
 * @example
 * weddingFileTypesFor(creativeLead, "create", projectId); // every kind but the agreement and the guest list
 */
export const weddingFileTypesFor = (
  principal: PolicyPrincipal,
  action: WeddingFileAction,
  projectId: string,
): readonly WeddingFileType[] =>
  WEDDING_FILE_TYPES.filter((type) => canWeddingFile(principal, action, { projectId, type }));
