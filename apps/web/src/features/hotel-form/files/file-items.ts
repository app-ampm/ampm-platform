import {
  CONTENT_KIND_FAMILY,
  HOTEL_FORM_FILE_COPY,
  HOTEL_FORM_FILE_SLOT_RULES,
  fileSizeText,
  type HotelFormFileSlot,
  type HotelFormFileView,
} from "@ampm/core";
import type { FileItemAction, FileItemState, FileItemView } from "@ampm/web-forms";

import type { LocalUpload, UploadPhase } from "./file-uploads";

const COPY = HOTEL_FORM_FILE_COPY;

/** One upload field's place: its slot, and the room or venue row for a row's photos. */
export interface SlotPlace {
  readonly slot: HotelFormFileSlot;
  readonly rowId: string | null;
}

/** What a file's presses do, and how a kept photo's caption is edited; given by the field. */
export interface FileItemHandlers {
  readonly accept: string;
  readonly remove: (file: HotelFormFileView) => void;
  /** A kept file's replacement chosen; none where nothing can be sent (no uploads). */
  readonly replace: ((file: HotelFormFileView, by: File) => void) | null;
  readonly retry: (id: string) => void;
  readonly dismiss: (id: string) => void;
  /** A kept photo's caption field, or null for a document. */
  readonly caption: (file: HotelFormFileView) => FileItemView["caption"];
  /** A signed thumbnail made absolute against the API. */
  readonly mediaUrl: (url: string | null) => string | null;
}

const inPlace =
  ({ slot, rowId }: SlotPlace) =>
  (file: { readonly slot: HotelFormFileSlot; readonly rowId: string | null }) =>
    file.slot === slot && file.rowId === rowId;

/** "2.4 MB, PDF", and who sent it when it was not the person signed in. */
function keptDetail(file: HotelFormFileView): string {
  const size = fileSizeText(file.sizeBytes);
  const detail = file.kind ? `${size}, ${CONTENT_KIND_FAMILY[file.kind]}` : size;
  return file.isYours || file.uploadedBy === null
    ? detail
    : `${detail}. ${COPY.sentBy(file.uploadedBy)}`;
}

/** A kept file's presses: Replace (where files can be sent), then Remove, each named after the file. */
function keptActions(file: HotelFormFileView, handlers: FileItemHandlers): FileItemAction[] {
  const { replace } = handlers;
  const remove: FileItemAction = {
    key: "remove",
    text: COPY.remove,
    label: COPY.removeNamed(file.name),
    onPress: () => handlers.remove(file),
  };
  if (replace === null) return [remove];
  return [
    {
      key: "replace",
      text: COPY.replace,
      label: COPY.replaceNamed(file.name),
      accept: handlers.accept,
      onChoose: (by) => replace(file, by),
    },
    remove,
  ];
}

/** A file the draft holds: kept, with its presses; or registered and not finished here. */
function draftItem(file: HotelFormFileView, handlers: FileItemHandlers): FileItemView {
  if (file.status !== "stored")
    return {
      key: file.id,
      name: file.name,
      detail: fileSizeText(file.sizeBytes),
      state: "unfinished",
      stateText: COPY.states.unfinished,
      message: file.isYours ? COPY.unfinishedYours : COPY.unfinishedTheirs,
      actions: [],
    };
  return {
    key: file.id,
    name: file.name,
    detail: keptDetail(file),
    state: "kept",
    stateText: COPY.states.kept,
    thumbnailUrl: handlers.mediaUrl(file.thumbnailUrl),
    caption: handlers.caption(file),
    actions: keptActions(file, handlers),
  };
}

const ITEM_STATE: Readonly<Record<UploadPhase, FileItemState>> = {
  queued: "preparing",
  preparing: "preparing",
  sending: "sending",
  checking: "checking",
  waiting: "waiting",
  refused: "refused",
};

/** The chip's words for a file chosen here. */
function uploadStateText(upload: LocalUpload): string {
  if (upload.phase === "sending") return COPY.states.sending(sentPercent(upload));
  return COPY.states[upload.phase];
}

const sentPercent = (upload: LocalUpload): number =>
  upload.sizeBytes === 0 ? 0 : Math.min(100, Math.round((upload.sent / upload.sizeBytes) * 100));

/** A file chosen here, until the draft holds it as kept: its progress, its wait or its refusal. */
function uploadItem(upload: LocalUpload, handlers: FileItemHandlers): FileItemView {
  const actions: FileItemAction[] = [];
  const isRetryable = upload.phase === "waiting" || (upload.phase === "refused" && upload.canRetry);
  if (isRetryable)
    actions.push({
      key: "retry",
      text: COPY.retry,
      label: COPY.retryNamed(upload.name),
      onPress: () => handlers.retry(upload.id),
    });
  if (upload.phase === "refused")
    actions.push({
      key: "dismiss",
      text: COPY.dismiss,
      label: COPY.dismissNamed(upload.name),
      onPress: () => handlers.dismiss(upload.id),
    });
  return {
    key: upload.id,
    name: upload.name,
    detail: fileSizeText(upload.sizeBytes),
    state: ITEM_STATE[upload.phase],
    stateText: uploadStateText(upload),
    progress: upload.phase === "sending" ? sentPercent(upload) / 100 : null,
    message: upload.phase === "checking" ? COPY.checkingNote : upload.message,
    thumbnailUrl: upload.previewUrl,
    actions,
  };
}

/**
 * One upload field's files: what the draft holds there (kept, or registered and not finished; a file
 * refused before this page opened is left out, its reason said when it was sent), oldest first, then the
 * files chosen here that the draft does not hold as kept yet.
 *
 * @example
 * fileItemsOf({ slot: "food_menu", rowId: null }, draft.files, uploads, handlers);
 */
export function fileItemsOf(
  place: SlotPlace,
  draftFiles: readonly HotelFormFileView[],
  uploads: readonly LocalUpload[],
  handlers: FileItemHandlers,
): FileItemView[] {
  const here = uploads.filter(inPlace(place));
  const chosenHere = new Set(here.map((upload) => upload.id));
  const held = draftFiles
    .filter(inPlace(place))
    .filter((file) => file.status !== "rejected" && !chosenHere.has(file.id));
  return [
    ...held.map((file) => draftItem(file, handlers)),
    ...here.map((upload) => uploadItem(upload, handlers)),
  ];
}

/**
 * How many more files a field takes: its cap less what holds a place there (kept, registered, and chosen
 * here on their way); a replacement takes no place of its own.
 *
 * @example
 * roomLeftIn({ slot: "fact_sheet", rowId: null }, draft.files, uploads); // 1
 */
export function roomLeftIn(
  place: SlotPlace,
  draftFiles: readonly HotelFormFileView[],
  uploads: readonly LocalUpload[],
): number {
  const held = draftFiles.filter(inPlace(place)).filter((file) => file.status !== "rejected");
  const heldIds = new Set(held.map((file) => file.id));
  const onTheirWay = uploads
    .filter(inPlace(place))
    .filter(
      (upload) =>
        upload.phase !== "refused" && upload.replacesFileId === null && !heldIds.has(upload.id),
    );
  return Math.max(
    0,
    HOTEL_FORM_FILE_SLOT_RULES[place.slot].maxLive - held.length - onTheirWay.length,
  );
}
