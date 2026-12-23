import type { TeamPicture } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { PictureWrites } from "./picture-writes";

export interface RemovePictureSheetProps {
  readonly remove: PictureWrites["remove"];
  readonly picture: TeamPicture;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** Asks before a picture is taken off a draft. */
export function RemovePictureSheet({ remove, isOpen, onClose, ...rest }: RemovePictureSheetProps) {
  // Taken off, the page goes on to the next picture while this closes.
  const picture = useAtOpening(isOpen, rest.picture);
  const change = useSheetChange(onClose);
  const submit = (): void => {
    if (remove.isPending) return;
    change(remove, picture.id, () => ({ title: "The picture is off", tone: "success" }));
  };
  return (
    <ConfirmSheet
      open={isOpen}
      onClose={onClose}
      title={picture.caption ? `Take “${picture.caption}” off?` : "Take this picture off?"}
      description="It leaves this version. The family never saw it."
      confirmLabel="Take it off"
      cancelLabel="Not now"
      destructive
      loading={remove.isPending}
      onConfirm={submit}
      testID="version-picture-remove"
    />
  );
}
