import { useMutation, useQuery } from "@tanstack/react-query";
import {
  documentLinkView,
  vendorProposalItem,
  vendorProposalList,
  vendorProposalPlaces,
  type DocumentLinkView,
  type VendorProposalCreateInput,
  type VendorProposalItem,
  type VendorProposalList,
  type VendorProposalPlaces,
  type VendorProposalShareRequest,
  type VendorProposalUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useReadVendorPricesAgain } from "./use-vendor-options";
import { WEDDINGS_PATH } from "./use-weddings";
import { useReadWeddingVendorsAgain, weddingVendorsKey } from "./vendor-keys";

/*
 * What AMPM offers a wedding's family for its vendors' work, version by version, as the team works with it (TW-39,
 * D-332). `cost`, `margin` and `quote` are on each for a reader who may know them. The family's answer is an approval's.
 */

const proposalsKey = (projectId: string) => [...weddingVendorsKey(projectId), "proposals"] as const;
const proposalsPath = (projectId: string) => `${WEDDINGS_PATH}/${projectId}/vendor-proposals`;

interface ReadOptions {
  readonly enabled?: boolean;
}

/**
 * Every version for every vendor of a wedding, each vendor's newest first.
 *
 *   const mine = useVendorProposals(projectId).data?.items.filter((item) => item.optionId === option.id);
 */
export function useVendorProposals(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<VendorProposalList>({
    queryKey: proposalsKey(projectId),
    queryFn: ({ signal }) => api.get(proposalsPath(projectId), vendorProposalList, signal),
    enabled,
  });
}

/** Where in the budget a price can go. Ask only for someone who shares one. */
export function useVendorProposalPlaces(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<VendorProposalPlaces>({
    queryKey: [...proposalsKey(projectId), "places"],
    queryFn: ({ signal }) =>
      api.get(`${proposalsPath(projectId)}/places`, vendorProposalPlaces, signal),
    enabled,
  });
}

/** Begin a version. The family sees nothing of it until it is shared. */
export function useCreateVendorProposal(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadWeddingVendorsAgain(projectId);
  return useMutation<VendorProposalItem, Error, VendorProposalCreateInput>({
    mutationFn: (body) =>
      api.request(proposalsPath(projectId), { method: "POST", body, schema: vendorProposalItem }),
    onSettled: readAgain,
  });
}

/** Change a draft: only the fields sent. */
export function useUpdateVendorProposal(projectId: string, proposalId: string) {
  const api = useApiClient();
  const readAgain = useReadWeddingVendorsAgain(projectId);
  return useMutation<VendorProposalItem, Error, VendorProposalUpdateRequest>({
    mutationFn: (body) =>
      api.request(`${proposalsPath(projectId)}/${proposalId}`, {
        method: "PATCH",
        body,
        schema: vendorProposalItem,
      }),
    onSettled: readAgain,
  });
}

/** Show a draft to the family, say where its price goes in the budget, and ask for their answer. */
export function useShareVendorProposal(projectId: string, proposalId: string) {
  const api = useApiClient();
  const readAgain = useReadVendorPricesAgain(projectId);
  return useMutation<VendorProposalItem, Error, VendorProposalShareRequest>({
    mutationFn: (body) =>
      api.request(`${proposalsPath(projectId)}/${proposalId}/share`, {
        method: "POST",
        body,
        schema: vendorProposalItem,
      }),
    onSettled: readAgain,
  });
}

/** Take back a version the family hasn't answered. */
export function useWithdrawVendorProposal(projectId: string, proposalId: string) {
  const api = useApiClient();
  const readAgain = useReadVendorPricesAgain(projectId);
  return useMutation<VendorProposalItem, Error, void>({
    mutationFn: () =>
      api.request(`${proposalsPath(projectId)}/${proposalId}/withdraw`, {
        method: "POST",
        schema: vendorProposalItem,
      }),
    onSettled: readAgain,
  });
}

/** Put a file beside a draft. The server types it by content and scans it. */
export function useAttachVendorProposalFile(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadWeddingVendorsAgain(projectId);
  return useMutation<
    VendorProposalItem,
    Error,
    { readonly proposalId: string; readonly file: BodyInit }
  >({
    mutationFn: ({ proposalId, file }) =>
      api.upload(`${proposalsPath(projectId)}/${proposalId}/file`, {
        body: file,
        contentType: "application/octet-stream",
        schema: vendorProposalItem,
      }),
    onSettled: readAgain,
  });
}

/** Mint a 15-minute link to a version's file: once per press, since every link is written down. */
export function useVendorProposalFileLink(projectId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, string>({
    mutationFn: async (proposalId) => {
      const path = `${proposalsPath(projectId)}/${proposalId}/file/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
