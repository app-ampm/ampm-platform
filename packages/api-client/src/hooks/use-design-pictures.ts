import { designVersionPath, useReadDesignsAgain, type DesignVersionOf } from "./design-keys";
import {
  useAddVersionPicture,
  useDeleteVersionPicture,
  useUpdateVersionPicture,
  type PicturesOf,
} from "./version-pictures";

/* The pictures of a design's version while it is a draft (D-336): `version-pictures.ts` at a design's own address. */

function usePicturesOf(of: DesignVersionOf): PicturesOf {
  const readAgain = useReadDesignsAgain(of.projectId);
  return { path: `${designVersionPath(of)}/pictures`, readAgain };
}

/** Add one: it is written down, then its bytes are sent and checked. */
export const useAddDesignPicture = (of: DesignVersionOf) => useAddVersionPicture(usePicturesOf(of));

/** Change its caption, or whether AMPM may use it. */
export const useUpdateDesignPicture = (of: DesignVersionOf) =>
  useUpdateVersionPicture(usePicturesOf(of));

/** Take one off the draft. */
export const useDeleteDesignPicture = (of: DesignVersionOf) =>
  useDeleteVersionPicture(usePicturesOf(of));
