import { useMutation } from "@tanstack/react-query";
import {
  designPicture,
  designRemoved,
  type DesignPicture,
  type DesignPictureCreateInput,
  type DesignPictureUpdateRequest,
  type DesignRemoved,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { writeDownThenSend } from "./add-media";
import { designVersionPath, useReadDesignsAgain, type DesignVersionOf } from "./design-keys";

/* The pictures of a version while it is a draft (D-336). Once the family is shown it, none is added, changed or taken off. */

const picturesPath = (of: DesignVersionOf): string => `${designVersionPath(of)}/pictures`;

/** A picked picture, with what is said of it. */
export interface AddDesignPictureInput extends DesignPictureCreateInput {
  /** Its bytes (a File or Blob on the web). */
  readonly file: BodyInit;
}

/** Add one: it is written down, then its bytes are sent and checked. */
export function useAddDesignPicture(of: DesignVersionOf) {
  const api = useApiClient();
  const readAgain = useReadDesignsAgain(of.projectId);
  return useMutation<DesignPicture, Error, AddDesignPictureInput>({
    mutationFn: ({ file, ...body }) =>
      writeDownThenSend(api, { path: picturesPath(of), body, schema: designPicture }, file),
    onSettled: readAgain,
  });
}

/** Change its caption, or whether AMPM may use it. */
export function useUpdateDesignPicture(of: DesignVersionOf) {
  const api = useApiClient();
  const readAgain = useReadDesignsAgain(of.projectId);
  return useMutation<
    DesignPicture,
    Error,
    { readonly pictureId: string; readonly body: DesignPictureUpdateRequest }
  >({
    mutationFn: ({ pictureId, body }) =>
      api.request(`${picturesPath(of)}/${pictureId}`, {
        method: "PATCH",
        body,
        schema: designPicture,
      }),
    onSettled: readAgain,
  });
}

/** Take one off the draft. */
export function useDeleteDesignPicture(of: DesignVersionOf) {
  const api = useApiClient();
  const readAgain = useReadDesignsAgain(of.projectId);
  return useMutation<DesignRemoved, Error, string>({
    mutationFn: (pictureId) =>
      api.request(`${picturesPath(of)}/${pictureId}`, { method: "DELETE", schema: designRemoved }),
    onSettled: readAgain,
  });
}
