import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  documentLinkView,
  weddingContract,
  type ContractMoveRequest,
  type DocumentLinkView,
  type WeddingContract,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { contractsPath, useReadContractsAgain } from "./use-contracts";
import { STAFF_MILESTONES_QUERY_KEY } from "./use-staff-booking-milestones";
import { STAFF_ENQUIRIES_QUERY_KEY } from "./use-staff-enquiries";

/* What is done with a contract that is written (D-324): its paper, and where it stands. */

type OneContract = Pick<WeddingContract, "id" | "party">;

const pathTo = (projectId: string, { id, party }: OneContract): string =>
  `${contractsPath(projectId, party)}/${id}`;

/**
 * Move a contract on. Signing one with a hotel or a vendor binds the budget lines it pays for, and signing or
 * ending one with a hotel moves a step of its enquiry, so the enquiries are read again too.
 *
 *   const move = useMoveContract(wedding.id, contract);
 *   move.mutate({ to: "signed", signedAt: "2027-01-10" });
 */
export function useMoveContract(projectId: string, contract: OneContract) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const readAgain = useReadContractsAgain(projectId);
  return useMutation<WeddingContract, Error, ContractMoveRequest>({
    mutationFn: (body) =>
      api.request(`${pathTo(projectId, contract)}/moves`, {
        method: "POST",
        body,
        schema: weddingContract,
      }),
    onSettled: () => {
      readAgain();
      if (contract.party !== "hotel") return;
      for (const queryKey of [STAFF_ENQUIRIES_QUERY_KEY, STAFF_MILESTONES_QUERY_KEY]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}

/** Attach its paper: a PDF or a picture of it, typed and scanned by the server. A new one is its next version. */
export function useAttachContractFile(projectId: string, contract: OneContract) {
  const api = useApiClient();
  const readAgain = useReadContractsAgain(projectId);
  return useMutation<WeddingContract, Error, { readonly file: BodyInit }>({
    mutationFn: ({ file }) =>
      api.upload(`${pathTo(projectId, contract)}/file`, {
        body: file,
        contentType: "application/octet-stream",
        schema: weddingContract,
      }),
    onSettled: readAgain,
  });
}

/** Mint a 15-minute link to its paper. A mutation, since every link is written down: once per press. */
export function useContractFileLink(projectId: string, contract: OneContract) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, void>({
    mutationFn: async () => {
      const path = `${pathTo(projectId, contract)}/file/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
