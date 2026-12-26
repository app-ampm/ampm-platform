import type { LostItem, LostItemOwner, LostItemPhoto } from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import { fullName } from "../guests/guest-name.js";
import type { RecordPicture } from "../media/record-pictures.service.js";
import type { LostItemRow } from "./lost-property.repository.js";

function ownerOf({ ownerId, owner, ownerName }: LostItemRow): LostItemOwner | null {
  if (owner) return { guestId: ownerId, name: fullName(owner), household: owner.household.name };
  return ownerName === null ? null : { guestId: null, name: ownerName, household: null };
}

/** One that was scanned and kept; a photo on its way isn't there yet. */
const toPhoto = ({ id, thumbnailUrl, webUrl }: RecordPicture): LostItemPhoto[] =>
  thumbnailUrl === null || webUrl === null ? [] : [{ id, thumbnailUrl, webUrl }];

export const toLostItem = (row: LostItemRow, pictures: readonly RecordPicture[]): LostItem => ({
  id: row.id,
  what: row.what,
  place: row.place,
  functionId: row.functionId,
  foundOn: isoDay(row.foundOn),
  keptAt: row.keptAt,
  status: row.status,
  owner: ownerOf(row),
  outcome: row.outcome,
  settledAt: row.settledAt?.toISOString() ?? null,
  by: row.finder.name,
  photos: pictures.filter(({ ownerId }) => ownerId === row.id).flatMap(toPhoto),
  version: row.version,
});
