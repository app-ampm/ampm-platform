import {
  useDeleteMenu,
  useDeleteMenuVersion,
  useMoveMenu,
  useUpdateMenuVersion,
  useWithdrawMenuVersion,
  type MenuVersionOf,
} from "@ampm/api-client";
import type { MenuCourses } from "@ampm/core";

import type { SheetWrite } from "@/features/shown-versions/picture-writes";
import type { VersionMove } from "@/features/shown-versions/version-moves";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

/** Each move's own route, for the sheet that asks before one. */
export function useMenuMoves(
  of: MenuVersionOf,
): Readonly<Record<VersionMove, SheetWrite<unknown, void>>> {
  const place = useMoveMenu(of);
  return {
    "take-back": useWithdrawMenuVersion(of),
    "delete-version": useDeleteMenuVersion(of),
    "put-away": {
      mutateAsync: () => place.mutateAsync("close"),
      isPending: place.isPending,
    },
    delete: useDeleteMenu(of),
  };
}

export interface CoursesSave {
  readonly isPending: boolean;
  /** Writes the draft's courses as they are to be from now on, and says what was done. */
  readonly save: (courses: MenuCourses, done: string) => void;
}

/**
 * How a sheet writes a draft's courses: the whole of them at once, as the server takes them, one change at a time.
 *
 *   const { save } = useCoursesSave(of, onClose);
 *   save(withoutCourse(courses, 2), "Sweet is off the menu");
 */
export function useCoursesSave(of: MenuVersionOf, onClose: () => void): CoursesSave {
  const update = useUpdateMenuVersion(of);
  const change = useSheetChange(onClose);
  return {
    isPending: update.isPending,
    save: (courses, done) => {
      if (update.isPending) return;
      change(update, { courses }, () => ({ title: done, tone: "success" }));
    },
  };
}
