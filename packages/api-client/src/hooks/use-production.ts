import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  artistFees,
  documentLinkView,
  weddingProduction,
  type ArtistCreateInput,
  type ArtistFeeRequest,
  type ArtistFees,
  type ArtistMoveRequest,
  type ArtistUpdateRequest,
  type DocumentLinkView,
  type ProductionItemCreateInput,
  type ProductionItemMoveRequest,
  type ProductionItemUpdateRequest,
  type WeddingProduction,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { functionsKey } from "./use-wedding-functions";
import { LATE_QUERY_KEY } from "./use-wedding-late";
import { productionKey, readinessKey, WEDDINGS_PATH } from "./wedding-keys";

/*
 * Who performs at a wedding's functions and what each stage needs (TW-64, D-405). Each write answers with all of it;
 * what an act is paid is asked for apart, by those who read AMPM's own costs.
 */

const pathOf = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/production`;
const feesKey = (projectId: string) => [...productionKey(projectId), "fees"] as const;

/** The acts and the things of each function. */
export function useProduction(
  projectId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<WeddingProduction>({
    queryKey: productionKey(projectId),
    queryFn: ({ signal }) => api.get(pathOf(projectId), weddingProduction, signal),
    enabled,
  });
}

interface ProductionWrite {
  readonly method: "POST" | "PATCH" | "PUT" | "DELETE";
  /** After the production's own address. */
  readonly path: string;
  readonly body?: object;
}

/** Puts the answer of a write on the page. */
function useAnswer(projectId: string) {
  const queryClient = useQueryClient();
  const queryKey = productionKey(projectId);
  return {
    keep: (production: WeddingProduction): void =>
      void queryClient.setQueryData(queryKey, production),
    readAgain: (): void => void queryClient.invalidateQueries({ queryKey }),
    /** A thing that was tested ticks its check, and its function's standing follows. */
    checksMoved: (): void => {
      for (const key of [readinessKey(projectId), functionsKey(projectId), LATE_QUERY_KEY]) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
  };
}

function useProductionWrite<Given>(
  projectId: string,
  write: (given: Given) => ProductionWrite,
  { movesChecks = false }: { readonly movesChecks?: boolean } = {},
) {
  const api = useApiClient();
  const { keep, readAgain, checksMoved } = useAnswer(projectId);
  return useMutation<WeddingProduction, Error, Given>({
    mutationFn: (given) => {
      const { path, ...sent } = write(given);
      return api.request(`${pathOf(projectId)}${path}`, { ...sent, schema: weddingProduction });
    },
    onSuccess: (production) => {
      keep(production);
      if (movesChecks) checksMoved();
    },
    onError: readAgain,
  });
}

/**
 * Add an act to a function.
 *
 *   const add = useAddArtist(wedding.id);
 *   add.mutate({ functionId, performance: "Shehnai, live", artistName: null, ... });
 */
export const useAddArtist = (projectId: string) =>
  useProductionWrite<ArtistCreateInput>(projectId, (body) => ({
    method: "POST",
    path: "/artists",
    body,
  }));

export interface ArtistChange {
  readonly artistId: string;
  readonly change: ArtistUpdateRequest;
}
export const useChangeArtist = (projectId: string) =>
  useProductionWrite<ArtistChange>(projectId, ({ artistId, change }) => ({
    method: "PATCH",
    path: `/artists/${artistId}`,
    body: change,
  }));

export interface ArtistMove {
  readonly artistId: string;
  readonly move: ArtistMoveRequest;
}
/** Say how far an act is: held, booked, performed, or called off. */
export const useMoveArtist = (projectId: string) =>
  useProductionWrite<ArtistMove>(projectId, ({ artistId, move }) => ({
    method: "PUT",
    path: `/artists/${artistId}/status`,
    body: move,
  }));

/** Take away one written down by mistake, by its id. */
export const useRemoveArtist = (projectId: string) =>
  useProductionWrite<string>(projectId, (artistId) => ({
    method: "DELETE",
    path: `/artists/${artistId}`,
  }));

const MOVES_CHECKS = { movesChecks: true } as const;

/** Add a thing a function's stage needs. */
export const useAddProductionItem = (projectId: string) =>
  useProductionWrite<ProductionItemCreateInput>(
    projectId,
    (body) => ({ method: "POST", path: "/items", body }),
    MOVES_CHECKS,
  );

export interface ProductionItemChange {
  readonly itemId: string;
  readonly change: ProductionItemUpdateRequest;
}
export const useChangeProductionItem = (projectId: string) =>
  useProductionWrite<ProductionItemChange>(
    projectId,
    ({ itemId, change }) => ({ method: "PATCH", path: `/items/${itemId}`, body: change }),
    MOVES_CHECKS,
  );

export interface ProductionItemMove {
  readonly itemId: string;
  readonly move: ProductionItemMoveRequest;
}
/** Say where a thing is; one that is tested ticks the check it stands behind. */
export const useMoveProductionItem = (projectId: string) =>
  useProductionWrite<ProductionItemMove>(
    projectId,
    ({ itemId, move }) => ({ method: "PUT", path: `/items/${itemId}/status`, body: move }),
    MOVES_CHECKS,
  );

export const useRemoveProductionItem = (projectId: string) =>
  useProductionWrite<string>(
    projectId,
    (itemId) => ({ method: "DELETE", path: `/items/${itemId}` }),
    MOVES_CHECKS,
  );

/** What each act is paid; asked only for those who read AMPM's own costs. */
export function useArtistFees(projectId: string, { enabled }: { readonly enabled: boolean }) {
  const api = useApiClient();
  return useQuery<ArtistFees>({
    queryKey: feesKey(projectId),
    queryFn: ({ signal }) => api.get(`${pathOf(projectId)}/artists/fees`, artistFees, signal),
    enabled,
  });
}

/** Which act a fee is of, and what it is; null takes it away. */
export interface ArtistFeeChange extends ArtistFeeRequest {
  readonly artistId: string;
}

export function useSetArtistFee(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = feesKey(projectId);
  return useMutation<ArtistFees, Error, ArtistFeeChange>({
    mutationFn: ({ artistId, fee }) =>
      api.request(`${pathOf(projectId)}/artists/${artistId}/fee`, {
        method: "PUT",
        body: { fee },
        schema: artistFees,
      }),
    onSuccess: (fees) => void queryClient.setQueryData(queryKey, fees),
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

/** A paper for an act, under the name it is given. */
export interface ArtistFileAdded {
  readonly artistId: string;
  readonly title: string;
  readonly isRider: boolean;
  readonly file: BodyInit;
}

/** Keep a paper with an act: its rider, a list of its songs, a track. */
export function useAddArtistFile(projectId: string) {
  const api = useApiClient();
  const { keep, readAgain } = useAnswer(projectId);
  return useMutation<WeddingProduction, Error, ArtistFileAdded>({
    mutationFn: ({ artistId, title, isRider, file }) => {
      const asked = new URLSearchParams({ title, isRider: String(isRider) }).toString();
      return api.upload(`${pathOf(projectId)}/artists/${artistId}/files?${asked}`, {
        body: file,
        contentType: "application/octet-stream",
        schema: weddingProduction,
      });
    },
    onSuccess: keep,
    onError: readAgain,
  });
}

/** Which paper of which act. */
export interface ArtistFileAt {
  readonly artistId: string;
  readonly fileId: string;
}
export const useRemoveArtistFile = (projectId: string) =>
  useProductionWrite<ArtistFileAt>(projectId, ({ artistId, fileId }) => ({
    method: "DELETE",
    path: `/artists/${artistId}/files/${fileId}`,
  }));

/** Mint a 15-minute link to a paper of an act: written down, so once per press. */
export function useArtistFileLink(projectId: string, artistId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, string>({
    mutationFn: async (fileId) => {
      const path = `${pathOf(projectId)}/artists/${artistId}/files/${fileId}/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
