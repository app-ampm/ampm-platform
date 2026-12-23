import { useState } from "react";

import { MAX_MEDIA_UPLOAD_BYTES } from "@ampm/core";
import { Button, pickFile, Sheet, Stack, useToast, type PickedFile } from "@ampm/ui";

import { FilePickerRow } from "@/features/hotels-admin/file-picker-row";
import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { PictureFields, type PictureDraft } from "./picture-fields";
import type { PictureWrites } from "./picture-writes";

/** What a browser and a phone both show; the server looks at the bytes all the same. */
const PICTURE_KINDS = "image/jpeg,image/png,image/webp";
const LIMIT_MB = MAX_MEDIA_UPLOAD_BYTES / (1024 * 1024);

/** A new picture is AMPM's own work until somebody says otherwise. */
const blank = (): PictureDraft => ({ caption: "", rights: "owned" });

export interface AddPictureSheetProps {
  readonly add: PictureWrites["add"];
  readonly example: string;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** Called with the picture once it is there, to look at. */
  readonly onAdded: (pictureId: string) => void;
}

/** The chosen file, asked for inside the press, as a browser wants it. */
function usePicked() {
  const toast = useToast();
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const choose = async (): Promise<void> => {
    const file = await pickFile(PICTURE_KINDS);
    if (!file) return void toast.show({ title: "Add pictures from the website", tone: "info" });
    if (file.sizeBytes > MAX_MEDIA_UPLOAD_BYTES) {
      return void toast.show({
        title: `This file is over the ${LIMIT_MB} MB limit`,
        tone: "danger",
      });
    }
    setPicked(file);
  };
  return { picked, choose: () => void choose(), forget: () => setPicked(null) };
}

function useAddPicture({ add, isOpen, onClose, onAdded }: AddPictureSheetProps) {
  const { picked, choose, forget } = usePicked();
  const { draft, patch } = useSheetDraft(isOpen, null, blank);
  const close = (): void => {
    forget();
    onClose();
  };
  const change = useSheetChange(close);
  const submit = (): void => {
    if (!picked || add.isPending) return;
    const { file, mimeType, sizeBytes } = picked;
    const caption = textOrNull(withoutNul(draft.caption));
    change(add, { file, mimeType, sizeBytes, caption, rightsStatus: draft.rights }, ({ id }) => {
      onAdded(id);
      return { title: "Picture added", tone: "success" };
    });
  };
  return { picked, choose, draft, patch, close, submit, isPending: add.isPending };
}

/**
 * Add a picture to a draft (TW-40, TW-41): the file, its caption and whether AMPM may use it. Its bytes are checked before
 * anybody is shown it.
 *
 *   <AddPictureSheet add={writes.add} example="e.g. The front" isOpen={isAdding} onClose={close} onAdded={look} />
 */
export function AddPictureSheet(props: AddPictureSheetProps) {
  const form = useAddPicture(props);
  return (
    <Sheet
      open={props.isOpen}
      onClose={form.close}
      title="Add a picture"
      // An upload under way goes on without the sheet, and says how it went in a toast.
      asksBeforeClosing={!form.isPending}
      footer={
        <Button
          fullWidth
          disabled={form.picked === null}
          loading={form.isPending}
          onPress={form.submit}
          testID="version-picture-submit"
        >
          {form.picked ? "Add the picture" : "Choose a file first"}
        </Button>
      }
      testID="version-picture-add"
    >
      <Stack gap={4}>
        <FilePickerRow
          picked={form.picked}
          label={form.picked?.name ?? "JPEG, PNG or WebP"}
          onChoose={form.choose}
          testID="version-picture"
        />
        <PictureFields draft={form.draft} onChange={form.patch} example={props.example} />
      </Stack>
    </Sheet>
  );
}
