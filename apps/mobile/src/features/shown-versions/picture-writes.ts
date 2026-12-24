import type { AddVersionPictureInput, VersionPictureChange } from "@ampm/api-client";
import type { TeamPicture } from "@ampm/core";

/** One write as a sheet sends it: the hook's own mutation, whatever the picture is of. */
export interface SheetWrite<Answer, Given> {
  readonly mutateAsync: (given: Given) => Promise<Answer>;
  readonly isPending: boolean;
}

/**
 * How the pictures of one draft are written: a design's hooks or an invitation's (D-336, D-338).
 *
 *   const writes: PictureWrites = {
 *     add: useAddDesignPicture(of),
 *     change: useUpdateDesignPicture(of),
 *     remove: useDeleteDesignPicture(of),
 *   };
 */
export interface PictureWrites {
  readonly add: SheetWrite<TeamPicture, AddVersionPictureInput>;
  readonly change: SheetWrite<TeamPicture, VersionPictureChange>;
  readonly remove: SheetWrite<unknown, string>;
}
