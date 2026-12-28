import { useState } from "react";

import { useSetWeddingGallery } from "@ampm/api-client";
import { Button, ConfirmSheet } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

/** Takes the link to a closed wedding's photos off the family's home. It can't be put back there, so it asks. */
export function DropPhotosLink({ projectId }: { readonly projectId: string }) {
  const [isOpen, setOpen] = useState(false);
  const close = (): void => setOpen(false);
  const set = useSetWeddingGallery(projectId);
  const change = useSheetChange(close);
  const gone = { title: "The link is off their home", tone: "success" } as const;
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onPress={() => setOpen(true)}
        testID="closing-photos-drop"
      >
        Take it away
      </Button>
      <ConfirmSheet
        open={isOpen}
        onClose={close}
        title="Take the link off their home?"
        description="The family can’t open their photos from AMPM any more. This wedding is closed, so another link goes in only once it is opened again."
        confirmLabel="Take it away"
        destructive
        loading={set.isPending}
        onConfirm={() => change(set, { gallery: null }, () => gone)}
        testID="closing-photos-drop-sheet"
      />
    </>
  );
}
