import { useState } from "react";

import type { AddMediaInput } from "@ampm/api-client";
import {
  isAppError,
  MAX_MEDIA_UPLOAD_BYTES,
  type MediaKind,
  type MediaVisibility,
} from "@ampm/core";
import {
  Button,
  pickFile,
  Row,
  Sheet,
  Stack,
  Text,
  useToast,
  useUnsavedField,
  type PickedFile,
} from "@ampm/ui";

import { MediaDetailsFields, type MediaDraft } from "./media-details-fields";
import type { VisibilityChoices } from "./media.format";

/** Filenames a blank browser MIME still identifies as a video the server can sniff (ISO-BMFF ftyp). */
const VIDEO_FILE = /\.(mp4|m4v|mov)$/i;

export interface AddMediaSheetProps<Visibility extends MediaVisibility> {
  /** The mutation that adds it, where the photos are kept. */
  readonly add: {
    readonly isPending: boolean;
    readonly mutate: (
      input: AddMediaInput<Visibility>,
      callbacks: { readonly onSuccess: () => void; readonly onError: (error: Error) => void },
    ) => void;
  };
  /** Who can be let see it; a new one starts with the first. */
  readonly visibilities: VisibilityChoices<Visibility>;
  readonly open: boolean;
  readonly onClose: () => void;
}

function kindOf(file: PickedFile): MediaKind {
  return file.mimeType.startsWith("video/") || VIDEO_FILE.test(file.name) ? "video" : "image";
}

/** The chosen file's name and kind, or a placeholder when nothing is picked yet. */
function fileLabel(picked: PickedFile | null, kind: MediaKind | null): string {
  return picked ? `${picked.name}, ${kind === "video" ? "a video" : "a photo"}` : "No file chosen";
}

/** The register+upload input from the chosen file and the drafted detail (caption/visibility/rights). */
function inputFrom<Visibility extends MediaVisibility>(
  picked: PickedFile,
  kind: MediaKind,
  draft: MediaDraft<Visibility>,
): AddMediaInput<Visibility> {
  return {
    file: picked.file,
    mimeType: picked.mimeType,
    sizeBytes: picked.sizeBytes,
    kind,
    caption: draft.caption.trim() || null,
    visibility: draft.visibility,
    rightsStatus: draft.rights,
  };
}

/** Pick a file, enforce the shared size cap, and surface a toast when nothing usable was chosen. */
async function chooseFile(toast: ReturnType<typeof useToast>): Promise<PickedFile | null> {
  const file = await pickFile("image/*,video/*");
  if (!file) {
    toast.show({ title: "Add photos from the website", tone: "info" });
    return null;
  }
  if (file.sizeBytes > MAX_MEDIA_UPLOAD_BYTES) {
    const limitMb = MAX_MEDIA_UPLOAD_BYTES / (1024 * 1024);
    toast.show({ title: `This file is over the ${limitMb} MB limit`, tone: "danger" });
    return null;
  }
  return file;
}

/** The add form's state and its register+upload on save; kept out of the view so each stays small. */
function useAddMediaForm<Visibility extends MediaVisibility>({
  add,
  visibilities,
  onClose,
}: Omit<AddMediaSheetProps<Visibility>, "open">) {
  const toast = useToast();
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const blank: MediaDraft<Visibility> = {
    caption: "",
    visibility: visibilities[0],
    rights: "consent_required",
  };
  const [draft, setDraft] = useState(blank);
  const kind: MediaKind | null = picked ? kindOf(picked) : null;
  const dismiss = (): void => {
    setPicked(null);
    setDraft(blank);
    onClose();
  };
  const submit = (): void => {
    if (!picked || !kind || add.isPending) return;
    const noun = kind === "video" ? "video" : "photo";
    add.mutate(inputFrom(picked, kind, draft), {
      onSuccess: () => {
        toast.show({ title: kind === "video" ? "Video added" : "Photo added", tone: "success" });
        dismiss();
      },
      // The server enforces GP-20 (client visibility needs cleared rights); surface its message.
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : `Could not add the ${noun}`,
          tone: "danger",
        }),
    });
  };
  return {
    toast,
    picked,
    setPicked,
    kind,
    draft,
    setDraft,
    submit,
    dismiss,
    pending: add.isPending,
  };
}

/** The chosen file's name + kind, with a button to pick or change it. */
function FilePickerRow({
  picked,
  kind,
  onChoose,
}: {
  readonly picked: PickedFile | null;
  readonly kind: MediaKind | null;
  readonly onChoose: () => void;
}) {
  const choose = useUnsavedField(picked, onChoose);
  return (
    <Stack gap={2}>
      <Text variant="label" tone="muted">
        File
      </Text>
      <Row gap={3} align="center" justify="between">
        <Text
          variant="body"
          tone={picked ? "primary" : "muted"}
          numberOfLines={1}
          className="flex-1"
          testID="media-add-filename"
        >
          {fileLabel(picked, kind)}
        </Text>
        <Button
          variant="secondary"
          size="sm"
          icon="upload"
          accessibilityLabel={picked ? "Change the chosen file" : "Choose a file"}
          onPress={choose}
          testID="media-add-choose"
        >
          {picked ? "Change" : "Choose a file"}
        </Button>
      </Row>
    </Stack>
  );
}

/**
 * Add one photo or video (H1.1): choose a file, then caption it and set who sees it and its rights — all
 * before it is created, so an asset is never registered half-described. On save it is registered with the
 * chosen detail and its bytes uploaded in one go; the GP-20 rights gate is server-enforced.
 *
 *   <AddMediaSheet add={useAddHotelMedia(hotelId)} visibilities={VISIBILITY_OPTIONS} open={open} onClose={close} />
 */
export function AddMediaSheet<Visibility extends MediaVisibility>(
  props: AddMediaSheetProps<Visibility>,
) {
  const { open, visibilities } = props;
  const form = useAddMediaForm(props);
  const choose = async (): Promise<void> => {
    const file = await chooseFile(form.toast);
    if (file) form.setPicked(file);
  };
  const noun = form.kind === "video" ? "video" : "photo";
  return (
    <Sheet
      open={open}
      onClose={form.dismiss}
      title="Add a photo or video"
      size="full"
      // An upload under way goes on without the sheet, and says how it went in a toast.
      asksBeforeClosing={!form.pending}
      testID="media-add-sheet"
      footer={
        <Button
          fullWidth
          disabled={!form.picked}
          loading={form.pending}
          onPress={form.submit}
          testID="media-add-submit"
        >
          {form.picked ? `Add ${noun}` : "Add"}
        </Button>
      }
    >
      {open ? (
        <Stack gap={4}>
          <FilePickerRow picked={form.picked} kind={form.kind} onChoose={() => void choose()} />
          <MediaDetailsFields
            draft={form.draft}
            visibilities={visibilities}
            onChange={(patch) => form.setDraft((prev) => ({ ...prev, ...patch }))}
          />
        </Stack>
      ) : null}
    </Sheet>
  );
}
