import { useEffect } from "react";

/** A list kept in an order, changed in a working copy and saved in one go. */
export interface WorkingListProps {
  readonly canEdit: boolean;
  /** Told whether the copy differs from what is saved, for the mark on the list's own row. */
  readonly onUnsaved?: ((isUnsaved: boolean) => void) | undefined;
}

/** Says so whenever it changes. */
export function useTellUnsaved(isUnsaved: boolean, tell: WorkingListProps["onUnsaved"]): void {
  useEffect(() => tell?.(isUnsaved), [isUnsaved, tell]);
}
