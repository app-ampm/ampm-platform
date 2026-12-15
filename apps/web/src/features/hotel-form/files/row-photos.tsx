import { HOTEL_FORM_FILE_COPY, type HotelFormDraftView } from "@ampm/core";

import type { HotelFormSite } from "../hotel-form-provider";
import { FileSlot } from "./file-slot";

export interface RowPhotosProps {
  readonly site: HotelFormSite;
  readonly draft: HotelFormDraftView;
  readonly slot: "photo_room" | "photo_venue";
  /** The row the photos belong to: kept by its id, named by its name. */
  readonly row: { readonly rowId: string; readonly name: string };
}

/**
 * A room category's or a venue's own photos (D-197; plan §4.5, up to 6 a row), inside its row and named
 * after it once it has a name ("Photos of Deluxe"). They are kept by the row's id, so renaming the row
 * keeps them.
 *
 *   <RowPhotos site={site} draft={draft} slot="photo_room" row={row} />
 */
export function RowPhotos({ site, draft, slot, row }: RowPhotosProps) {
  const named = row.name.trim();
  return (
    <FileSlot
      site={site}
      draft={draft}
      place={{ slot, rowId: row.rowId }}
      legend={named ? HOTEL_FORM_FILE_COPY.photosOf(named) : undefined}
    />
  );
}
