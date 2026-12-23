import { useMutation } from "@tanstack/react-query";
import {
  recordRemoved,
  teamPicture,
  type RecordRemoved,
  type TeamPicture,
  type TeamPictureCreateInput,
  type TeamPictureUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { writeDownThenSend } from "./add-media";

/*
 * The pictures of a version while it is a draft: a design's (D-336) or an invitation's (D-338). Once the family is
 * shown it, none is added, changed or taken off.
 */

/** Where the pictures of one version live, and what is read again once they change. */
export interface PicturesOf {
  readonly path: string;
  readonly readAgain: () => void;
}

/** A picked picture, with what is said of it. */
export interface AddVersionPictureInput extends TeamPictureCreateInput {
  /** Its bytes (a File or Blob on the web). */
  readonly file: BodyInit;
}

/** What is changed of one picture. */
export interface VersionPictureChange {
  readonly pictureId: string;
  readonly body: TeamPictureUpdateRequest;
}

/** Add one: it is written down, then its bytes are sent and checked. */
export function useAddVersionPicture({ path, readAgain }: PicturesOf) {
  const api = useApiClient();
  return useMutation<TeamPicture, Error, AddVersionPictureInput>({
    mutationFn: ({ file, ...body }) =>
      writeDownThenSend(api, { path, body, schema: teamPicture }, file),
    onSettled: readAgain,
  });
}

/** Change its caption, or whether AMPM may use it. */
export function useUpdateVersionPicture({ path, readAgain }: PicturesOf) {
  const api = useApiClient();
  return useMutation<TeamPicture, Error, VersionPictureChange>({
    mutationFn: ({ pictureId, body }) =>
      api.request(`${path}/${pictureId}`, { method: "PATCH", body, schema: teamPicture }),
    onSettled: readAgain,
  });
}

/** Take one off the draft. */
export function useDeleteVersionPicture({ path, readAgain }: PicturesOf) {
  const api = useApiClient();
  return useMutation<RecordRemoved, Error, string>({
    mutationFn: (pictureId) =>
      api.request(`${path}/${pictureId}`, { method: "DELETE", schema: recordRemoved }),
    onSettled: readAgain,
  });
}

/** How often a record is read again while one of its pictures is still being checked. */
const WHILE_CHECKING_MS = 4000;

interface WithPictures {
  readonly versions: readonly { readonly pictures: readonly Pick<TeamPicture, "scanStatus">[] }[];
}

/**
 * How soon to read a record again by itself: every few seconds while a picture of it is being checked, else not.
 *
 *   refetchInterval: ({ state }) => whileChecking(state.data),
 */
export const whileChecking = (record: WithPictures | undefined): number | false =>
  record?.versions.some(({ pictures }) =>
    pictures.some(({ scanStatus }) => scanStatus === "pending"),
  )
    ? WHILE_CHECKING_MS
    : false;
