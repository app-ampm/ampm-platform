import type { ContractParty, WeddingContract, WeddingProjectStaffView } from "@ampm/core";
import { canMoveContract, contractReach, type ContractAction } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

import { CONTRACT_MOVES, type ContractMove } from "./contract-moves";
import { signingNeeds } from "./contracts.format";

/** What the person may do with one contract as it stands. */
export interface ContractRights {
  /** Change it: its lines and notes at any time before it is over. */
  readonly canEdit: boolean;
  /** Change its terms, which signing settles. */
  readonly canEditTerms: boolean;
  /** Attach its paper, or the next version of it. */
  readonly canAttach: boolean;
  /** Where they may move it now. */
  readonly moves: readonly ContractMove[];
}

export interface ContractPermissions {
  /** Whether the wedding has a Contracts tab for them. */
  readonly canOpen: boolean;
  /** Whose contracts they read: the client's, the hotels', the vendors'. */
  readonly reads: readonly ContractParty[];
  /** Whose they write. */
  readonly writes: readonly ContractParty[];
  readonly rightsOn: (contract: WeddingContract) => ContractRights;
}

/**
 * What the person may do with a wedding's contracts (permission-matrix §5.7, D-324): the hotel team keeps the
 * hotels', the vendor team the vendors', Sales reads the client's, and a Project Manager keeps only the
 * client's of their own weddings. Nothing changes on a finished wedding. The server decides.
 *
 *   const { reads, writes, rightsOn } = useContractPermissions(wedding);
 */
export function useContractPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status" | "projectLead">,
): ContractPermissions {
  const principal = useWeddingPrincipal()(wedding);
  const projectId = wedding.id;
  const reach = (action: ContractAction): readonly ContractParty[] =>
    principal ? contractReach(principal, action, projectId) : [];
  const isOpen = wedding.status !== "closed";
  const reads = reach("read");
  const rightsOn = (contract: WeddingContract): ContractRights => {
    const { party, status } = contract;
    const isOver = status === "completed" || status === "terminated";
    const canEdit = isOpen && !isOver && reach("update").includes(party);
    const mayMove = (to: ContractMove): boolean =>
      principal !== null &&
      canMoveContract(principal, { projectId, party }, status, to) &&
      (to !== "signed" || signingNeeds(contract) === null);
    return {
      canEdit,
      canEditTerms: canEdit && (status === "draft" || status === "sent"),
      canAttach: canEdit,
      moves: canEdit ? CONTRACT_MOVES.filter(mayMove) : [],
    };
  };
  return {
    canOpen: reads.length > 0,
    reads,
    writes: isOpen ? reach("create") : [],
    rightsOn,
  };
}
