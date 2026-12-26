import { useSetWeddingGallery } from "@ampm/api-client";
import { GALLERY_NOTE_MAX, galleryRequest, type GalleryLink } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text, type InputProps } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface PhotosLinkSheetProps {
  readonly projectId: string;
  /** What the family has now; null while there is none. */
  readonly gallery: GalleryLink | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

const LABELS = { url: "The link" } as const;
const ORDER = ["url"] as const;

const draftFrom = (gallery: GalleryLink | null) => ({
  url: gallery?.url ?? "",
  note: gallery?.note ?? "",
});
type Draft = ReturnType<typeof draftFrom>;

const requestOf = ({ url, note }: Draft) => ({
  gallery: { url: withoutNul(url).trim(), note: textOrNull(withoutNul(note)) },
});

/** The same rule as the server's, so what is wrong is said before it is sent. */
const errorsOf = (draft: Draft) => ({
  url: galleryRequest.safeParse(requestOf(draft)).error?.issues[0]?.message,
});

function TakeAway({ projectId, onClose }: Pick<PhotosLinkSheetProps, "projectId" | "onClose">) {
  const set = useSetWeddingGallery(projectId);
  const change = useSheetChange(onClose);
  const gone = { title: "The link is off their home", tone: "success" } as const;
  return (
    <Button
      variant="link"
      size="sm"
      className="self-center"
      loading={set.isPending}
      onPress={() => change(set, { gallery: null }, () => gone)}
      testID="photos-link-away"
    >
      Take the link away
    </Button>
  );
}

interface FieldsProps {
  readonly draft: Draft;
  readonly patch: (next: Partial<Draft>) => void;
  readonly urlError: string | undefined;
  readonly urlRef: InputProps["ref"];
}

function Fields({ draft, patch, urlError, urlRef }: FieldsProps) {
  return (
    <>
      <Input
        {...{ ref: urlRef, label: LABELS.url, required: true, inputMode: "url" }}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="e.g. https://photos.example.com/rhea-aarav"
        value={draft.url}
        onChangeText={(url) => patch({ url })}
        errorText={urlError}
        testID="photos-link-url"
      />
      <Input
        label="A line beside it"
        placeholder="e.g. 612 are ready. The film comes by 28 March."
        value={draft.note}
        onChangeText={(note) => patch({ note })}
        maxLength={GALLERY_NOTE_MAX}
        testID="photos-link-note"
      />
    </>
  );
}

/**
 * Where the photographer keeps a wedding's photos, for its family's home (D-428). They hear of the first link there is.
 *
 *   <PhotosLinkSheet {...{ projectId, gallery, isOpen }} onClose={close} />
 */
export function PhotosLinkSheet({ projectId, gallery, isOpen, onClose }: PhotosLinkSheetProps) {
  const set = useSetWeddingGallery(projectId);
  const change = useSheetChange(onClose);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, gallery, draftFrom);
  const { blocked, fieldRef } = useBlockedSave(LABELS, ORDER);
  const errors = errorsOf(draft);
  const save = (): void => {
    if (blocked(errors)) return setShowErrors(true);
    const said = { title: "The family has the link on their home", tone: "success" } as const;
    change(set, requestOf(draft), () => said);
  };
  const footer = (
    <Button fullWidth loading={set.isPending} onPress={save} testID="photos-link-save">
      Save the link
    </Button>
  );
  const urlError = showErrors ? errors.url : undefined;
  return (
    <Sheet
      {...{ open: isOpen, onClose, footer, testID: "photos-link-sheet" }}
      title="The link to their photos"
    >
      <Stack gap={4}>
        <Text tone="muted">
          Paste the photographer’s own link. AMPM keeps none of the photos, so check that it opens
          without a password, or say so in the line beside it.
        </Text>
        <Fields {...{ draft, patch, urlError }} urlRef={fieldRef("url")} />
        {gallery ? <TakeAway projectId={projectId} onClose={onClose} /> : null}
      </Stack>
    </Sheet>
  );
}
