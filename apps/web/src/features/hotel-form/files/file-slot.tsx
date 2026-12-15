import { useApiClient } from "@ampm/api-client";
import {
  HOTEL_FORM_FILE_COPY,
  HOTEL_FORM_FILE_SLOT_NAMES,
  HOTEL_FORM_FILE_SLOT_RULES,
  contentKindAccept,
  hotelFormSlotKinds,
  hotelFormSlotTakes,
  isHotelFormPhotoSlot,
  type HotelFormDraftView,
} from "@ampm/core";
import { FileSlotField } from "@ampm/web-forms";

import type { HotelFormSite } from "../hotel-form-provider";
import { fileItemsOf, roomLeftIn, type FileItemHandlers, type SlotPlace } from "./file-items";
import { useSlotActions } from "./use-slot-actions";
import type { UploadAnnouncement } from "./file-uploads";
import { useUploadsSnapshot } from "./use-file-uploads";

const COPY = HOTEL_FORM_FILE_COPY;

export interface FileSlotProps {
  readonly site: HotelFormSite;
  readonly draft: HotelFormDraftView;
  readonly place: SlotPlace;
  /** The field's legend, where the slot's own name is not enough ("Photos of Deluxe"). */
  readonly legend?: string | undefined;
}

/** The field's id, from its slot and row. */
const slotFieldId = ({ slot, rowId }: SlotPlace): string =>
  rowId === null ? `hf-files-${slot}` : `hf-files-${slot}-${rowId}`;

/** What a field's files do when pressed: through the layout's uploads, or the field's own calls. */
function useSlotHandlers(
  site: HotelFormSite,
  place: SlotPlace,
  actions: ReturnType<typeof useSlotActions>,
): FileItemHandlers {
  const api = useApiClient();
  const { uploads } = site;
  const isPhoto = isHotelFormPhotoSlot(place.slot);
  return {
    accept: contentKindAccept(hotelFormSlotKinds(place.slot)),
    remove: actions.remove,
    replace: uploads
      ? (file, by) => uploads.start({ ...place, replacesFileId: file.id }, [by])
      : null,
    retry: (id) => uploads?.retry(id),
    dismiss: (id) => uploads?.dismiss(id),
    caption: (file) => (isPhoto ? actions.caption(file) : null),
    mediaUrl: (url) => api.mediaUrl(url),
  };
}

/**
 * One upload field of the hotel form (D-197; plan §4.5): what the slot takes, the files the draft holds
 * there and those chosen on this page with their progress, waits and refusals, Replace and Remove on a
 * kept file, a caption on a kept photo, and the chooser while the slot has room (it says so when a choice
 * is more than the room left). Files go through the layout's uploads, so they keep going while the person
 * moves on; without them (a page drawn on its own) the field lists the draft's files only.
 *
 *   <FileSlot site={site} draft={draft} place={{ slot: "food_menu", rowId: null }} />
 */
/** The uploads' last announcement, if it was about a file in this slot; else nothing. */
function saidIn(place: SlotPlace, said: UploadAnnouncement | null): string {
  return said !== null && said.slot === place.slot && said.rowId === place.rowId ? said.text : "";
}

export function FileSlot({ site, draft, place, legend }: FileSlotProps) {
  const { uploads: chosen, announcement } = useUploadsSnapshot(site.uploads);
  const actions = useSlotActions(site);
  const handlers = useSlotHandlers(site, place, actions);
  const isPhoto = isHotelFormPhotoSlot(place.slot);
  const room = roomLeftIn(place, draft.files, chosen);
  const choose = (files: readonly File[]) => {
    if (files.length > room) return actions.setError(COPY.tooManyChosen(room));
    actions.setError(undefined);
    site.uploads?.start(place, files);
  };
  return (
    <FileSlotField
      id={slotFieldId(place)}
      legend={legend ?? HOTEL_FORM_FILE_SLOT_NAMES[place.slot]}
      help={hotelFormSlotTakes(place.slot)}
      items={fileItemsOf(place, draft.files, chosen, handlers)}
      accept={handlers.accept}
      multiple
      look={isPhoto ? "photos" : "documents"}
      chooseText={isPhoto ? COPY.choosePhotos : COPY.choose}
      canAdd={site.uploads !== undefined && room > 0}
      capText={COPY.full(HOTEL_FORM_FILE_SLOT_RULES[place.slot].maxLive, isPhoto)}
      emptyText={COPY.empty}
      announcement={actions.notes.announcement || saidIn(place, announcement)}
      error={actions.notes.error}
      onChoose={choose}
    />
  );
}
