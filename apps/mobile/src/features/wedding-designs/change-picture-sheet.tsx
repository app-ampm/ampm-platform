import { useUpdateDesignPicture, type DesignVersionOf } from "@ampm/api-client";
import type { DesignPicture } from "@ampm/core";
import { Button, Sheet } from "@ampm/ui";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { PictureFields, type PictureDraft } from "./picture-fields";

const draftFrom = ({ caption, rightsStatus }: DesignPicture): PictureDraft => ({
  caption: caption ?? "",
  rights: rightsStatus,
});
const bodyOf = ({ caption, rights }: PictureDraft) => ({
  caption: textOrNull(withoutNul(caption)),
  rightsStatus: rights,
});

export interface ChangePictureSheetProps {
  readonly of: DesignVersionOf;
  readonly picture: DesignPicture;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** Change what is said of a draft's picture: its caption, and whether AMPM may use it. */
export function ChangePictureSheet({ of, isOpen, onClose, ...rest }: ChangePictureSheetProps) {
  const picture = useAtOpening(isOpen, rest.picture);
  const { draft, patch } = useSheetDraft(isOpen, picture, draftFrom);
  const update = useUpdateDesignPicture(of);
  const change = useSheetChange(onClose);
  const submit = (): void => {
    if (update.isPending) return;
    const body = changedEntries(bodyOf(draft), bodyOf(draftFrom(picture)));
    if (Object.keys(body).length === 0) return onClose();
    change(update, { pictureId: picture.id, body }, () => ({
      title: "The picture is saved",
      tone: "success",
    }));
  };
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title="Change the picture’s words"
      footer={
        <Button fullWidth loading={update.isPending} onPress={submit} testID="design-picture-save">
          Save
        </Button>
      }
      testID="design-picture-change"
    >
      <PictureFields draft={draft} onChange={patch} />
    </Sheet>
  );
}
