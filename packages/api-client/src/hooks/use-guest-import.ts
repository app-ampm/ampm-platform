import { useMutation, useQuery } from "@tanstack/react-query";
import {
  guestImportCheck,
  guestImportFile,
  guestImportResult,
  type GuestImportCheck,
  type GuestImportFile,
  type GuestImportPlanInput,
  type GuestImportResult,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useReadGuestsAgain } from "./guest-keys";
import { WEDDINGS_PATH } from "./wedding-keys";

/*
 * Guests from a family's own Excel file or CSV (TW-58, D-360): the file is read, the plan for its columns is checked as
 * often as it changes, and then they are added. Only the last writes to the wedding's list.
 */

const importsPath = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/guest-imports`;

export interface GuestFileToRead {
  readonly file: BodyInit;
  /** Which sheet of a workbook; the first with people in it when left out. */
  readonly sheet?: number | undefined;
}

/**
 * Reads a file and answers what its columns look like. A file read later by the same person takes its place.
 *
 *   const read = useReadGuestFile(projectId);
 *   read.mutate({ file: picked.file });
 */
export function useReadGuestFile(projectId: string) {
  const api = useApiClient();
  return useMutation<GuestImportFile, Error, GuestFileToRead>({
    mutationFn: ({ file, sheet }) =>
      api.upload(`${importsPath(projectId)}${sheet === undefined ? "" : `?sheet=${sheet}`}`, {
        body: file,
        contentType: "application/octet-stream",
        schema: guestImportFile,
      }),
  });
}

export interface GuestImportOf {
  readonly projectId: string;
  /** Undefined until a file has been read. */
  readonly importId: string | undefined;
  /** Null while the plan is not one the server can check. */
  readonly plan: GuestImportPlanInput | null;
}

/** What the plan would add, read again each time it changes; the last answer stands meanwhile. */
export function useGuestImportCheck({ projectId, importId, plan }: GuestImportOf) {
  const api = useApiClient();
  return useQuery<GuestImportCheck>({
    queryKey: ["guest-import-check", projectId, importId, plan],
    queryFn: ({ signal }) =>
      api.request(`${importsPath(projectId)}/${importId}/check`, {
        method: "POST",
        body: plan,
        schema: guestImportCheck,
        signal,
      }),
    enabled: importId !== undefined && plan !== null,
    // Never what was counted of another file.
    placeholderData: (before, query) => (query?.queryKey[2] === importId ? before : undefined),
    // The names of a family's guests: kept no longer than the page that shows them.
    gcTime: 0,
  });
}

/** Adds them by the plan that was checked. A file is added once: a second press is refused. */
export function useAddGuestImport(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadGuestsAgain(projectId);
  return useMutation<
    GuestImportResult,
    Error,
    { readonly importId: string; readonly plan: GuestImportPlanInput }
  >({
    mutationFn: ({ importId, plan }) =>
      api.request(`${importsPath(projectId)}/${importId}/add`, {
        method: "POST",
        body: plan,
        schema: guestImportResult,
      }),
    onSettled: readAgain,
  });
}
