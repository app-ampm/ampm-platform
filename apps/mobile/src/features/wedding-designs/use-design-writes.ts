import {
  useAddDesignPicture,
  useDeleteDesign,
  useDeleteDesignPicture,
  useDeleteDesignVersion,
  useMoveDesign,
  useUpdateDesignPicture,
  useWithdrawDesignVersion,
  type DesignVersionOf,
} from "@ampm/api-client";

import type { PictureWrites, SheetWrite } from "@/features/shown-versions/picture-writes";
import type { VersionMove } from "@/features/shown-versions/version-moves";

/** How the pictures of a design's draft are written, for the sheets every kind of version shares. */
export const useDesignPictureWrites = (of: DesignVersionOf): PictureWrites => ({
  add: useAddDesignPicture(of),
  change: useUpdateDesignPicture(of),
  remove: useDeleteDesignPicture(of),
});

/** Each move's own route, for the sheet that asks before one. */
export function useDesignMoves(
  of: DesignVersionOf,
): Readonly<Record<VersionMove, SheetWrite<unknown, void>>> {
  const place = useMoveDesign(of);
  return {
    "take-back": useWithdrawDesignVersion(of),
    "delete-version": useDeleteDesignVersion(of),
    "put-away": {
      mutateAsync: () => place.mutateAsync("archive"),
      isPending: place.isPending,
    },
    delete: useDeleteDesign(of),
  };
}
