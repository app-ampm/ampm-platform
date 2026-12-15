import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  hotelFormFileRemoved,
  hotelFormFileView,
  type HotelFormDraftView,
  type HotelFormFileRegisterRequest,
  type HotelFormFileRemoved,
  type HotelFormFileUpdateRequest,
  type HotelFormFileView,
} from "@ampm/core";

import type { ApiClient } from "../client";
import { useApiClient } from "../provider";
import {
  HOTEL_FORM_DRAFT_QUERY_KEY,
  hotelFormMutationKey,
  type HotelFormSessionCall,
} from "./use-hotel-form";

/*
 * The hotel form's files (D-197 §3), the website's side: register a file the page is about to send, send
 * its bytes (with progress), change a kept file's caption or row, and remove it, each inside the form's
 * session (its token as the Bearer) and each answer parsed with core's strict schema. The cached draft
 * follows: a registered, sent or changed file is written in (a replacement retires the file it replaces),
 * a removed one leaves, and after each the draft is read again in the background for its budgets and its
 * completeness. A refused send keeps the file's place until the draft reads it as rejected.
 */

/** `POST /hotel-form/files`'s variables: the session and the file's registration. */
export interface HotelFormFileRegisterCall extends HotelFormSessionCall {
  readonly file: HotelFormFileRegisterRequest;
}

/** `POST /hotel-form/files/:fileId/content`'s variables: the file's bytes, told progress as they go. */
export interface HotelFormFileSendCall extends HotelFormSessionCall {
  readonly fileId: string;
  /** The file as the browser holds it (already downscaled, for a photo); its size is the one registered. */
  readonly body: Blob;
  readonly onProgress?: ((sentBytes: number, totalBytes: number) => void) | undefined;
  readonly signal?: AbortSignal | undefined;
}

/** `PATCH /hotel-form/files/:fileId`'s variables: a new caption, or a row's photo moved to another row. */
export interface HotelFormFileUpdateCall extends HotelFormSessionCall {
  readonly fileId: string;
  readonly change: HotelFormFileUpdateRequest;
}

/** `DELETE /hotel-form/files/:fileId`'s variables. */
export interface HotelFormFileRemoveCall extends HotelFormSessionCall {
  readonly fileId: string;
}

/**
 * The four file routes as plain calls on a client, for the hooks below and for a test.
 *
 * @example
 * const file = await hotelFormFileCalls(api).register({ sessionToken, file: registration });
 */
export function hotelFormFileCalls(api: ApiClient) {
  const path = (fileId?: string) =>
    fileId === undefined ? "/hotel-form/files" : `/hotel-form/files/${encodeURIComponent(fileId)}`;
  return {
    register: ({ sessionToken, file }: HotelFormFileRegisterCall): Promise<HotelFormFileView> =>
      api.request(path(), {
        method: "POST",
        body: file,
        schema: hotelFormFileView,
        accessToken: sessionToken,
      }),
    send: ({ sessionToken, fileId, body, onProgress, signal }: HotelFormFileSendCall) =>
      api.upload(`${path(fileId)}/content`, {
        body,
        contentType: "application/octet-stream",
        schema: hotelFormFileView,
        accessToken: sessionToken,
        onProgress,
        signal,
      }),
    update: ({
      sessionToken,
      fileId,
      change,
    }: HotelFormFileUpdateCall): Promise<HotelFormFileView> =>
      api.request(path(fileId), {
        method: "PATCH",
        body: change,
        schema: hotelFormFileView,
        accessToken: sessionToken,
      }),
    remove: ({ sessionToken, fileId }: HotelFormFileRemoveCall): Promise<HotelFormFileRemoved> =>
      api.request(path(fileId), {
        method: "DELETE",
        schema: hotelFormFileRemoved,
        accessToken: sessionToken,
      }),
  };
}

/** The cached draft's files, changed by `next`; nothing while no draft is cached. */
function withFiles(
  queryClient: QueryClient,
  next: (files: HotelFormDraftView["files"]) => HotelFormDraftView["files"],
): void {
  queryClient.setQueryData<HotelFormDraftView>(HOTEL_FORM_DRAFT_QUERY_KEY, (draft) =>
    draft === undefined ? draft : { ...draft, files: next(draft.files) },
  );
}

/** A file as the API answered it, in place of the cached one (or added), retiring what it replaces. */
function cacheFile(queryClient: QueryClient, file: HotelFormFileView): void {
  const retired = file.status === "stored" ? file.replacesFileId : null;
  withFiles(queryClient, (files) => {
    // A caption's answer mints no thumbnail link: the photo keeps the one the cache holds.
    const thumbnailUrl =
      file.thumbnailUrl ?? files.find((cached) => cached.id === file.id)?.thumbnailUrl ?? null;
    return [
      ...files.filter((cached) => cached.id !== file.id && cached.id !== retired),
      { ...file, thumbnailUrl },
    ];
  });
}

/** The draft read again in the background: its budgets and the fact sheet section's completeness. */
function readDraftAgain(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: HOTEL_FORM_DRAFT_QUERY_KEY });
}

/**
 * `POST /hotel-form/files`: registers a file before its bytes (its id made by the page). The file joins
 * the cached draft, waiting for its bytes.
 *
 *   const file = await useRegisterHotelFormFile().mutateAsync({ sessionToken, file: registration });
 */
export function useRegisterHotelFormFile() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<HotelFormFileView, Error, HotelFormFileRegisterCall>({
    mutationKey: hotelFormMutationKey("file-register"),
    mutationFn: (call) => hotelFormFileCalls(api).register(call),
    onSuccess: (file) => cacheFile(queryClient, file),
  });
}

/**
 * `POST /hotel-form/files/:fileId/content`: sends a registered file's bytes, telling progress. On success
 * the kept file replaces its cached registration; on any failure the draft is read again (a refused file
 * then shows its reason).
 *
 *   await useSendHotelFormFile().mutateAsync({ sessionToken, fileId, body: file, onProgress });
 */
export function useSendHotelFormFile() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<HotelFormFileView, Error, HotelFormFileSendCall>({
    mutationKey: hotelFormMutationKey("file-send"),
    mutationFn: (call) => hotelFormFileCalls(api).send(call),
    onSuccess: async (file) => {
      cacheFile(queryClient, file);
      await readDraftAgain(queryClient);
    },
    onError: () => readDraftAgain(queryClient),
  });
}

/**
 * `PATCH /hotel-form/files/:fileId`: a kept file's caption, or a room's or venue's photo moved to another
 * row.
 *
 *   await useUpdateHotelFormFile().mutateAsync({ sessionToken, fileId, change: { caption: "Lobby" } });
 */
export function useUpdateHotelFormFile() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<HotelFormFileView, Error, HotelFormFileUpdateCall>({
    mutationKey: hotelFormMutationKey("file-update"),
    mutationFn: (call) => hotelFormFileCalls(api).update(call),
    onSuccess: (file) => cacheFile(queryClient, file),
  });
}

/**
 * `DELETE /hotel-form/files/:fileId`: the file leaves the form (AMPM keeps its bytes); it leaves the
 * cached draft, which is then read again.
 *
 *   await useRemoveHotelFormFile().mutateAsync({ sessionToken, fileId });
 */
export function useRemoveHotelFormFile() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<HotelFormFileRemoved, Error, HotelFormFileRemoveCall>({
    mutationKey: hotelFormMutationKey("file-remove"),
    mutationFn: (call) => hotelFormFileCalls(api).remove(call),
    onSuccess: async ({ id }) => {
      withFiles(queryClient, (files) => files.filter((file) => file.id !== id));
      await readDraftAgain(queryClient);
    },
  });
}
