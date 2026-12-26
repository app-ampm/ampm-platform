import type {
  ArtistBooking,
  ArtistFile,
  DayFunction,
  DayVendor,
  FunctionProduction,
  ProductionItem,
} from "@ampm/core";

import type { DocumentRow } from "../documents/documents.repository.js";
import type { WeddingFunctionRow } from "../functions/wedding-functions.repository.js";
import { venueNamed } from "../functions/wedding-functions.view.js";
import { startOf } from "../readiness/checks.view.js";
import type { ArtistRow } from "./artists.repository.js";
import type { ProductionItemRow } from "./production-items.repository.js";

/** A vendor of the wedding as a stored act or thing names it. */
const vendorOf = (row: Pick<ArtistRow, "vendorAssignmentId" | "assignment">): DayVendor | null =>
  row.vendorAssignmentId && row.assignment
    ? { optionId: row.vendorAssignmentId, name: row.assignment.vendor.name }
    : null;

/** A paper of an act for the team. */
export const toArtistFile = (row: DocumentRow): ArtistFile => ({
  id: row.id,
  title: row.title,
  mimeType: row.mimeType,
  isRider: row.documentType === "rider",
  addedAt: row.createdAt.toISOString(),
});

/** One act for the wedding's team, without what it is paid. */
export const toArtist = (row: ArtistRow, files: readonly DocumentRow[]): ArtistBooking => ({
  id: row.id,
  performance: row.performance,
  artistName: row.artistName,
  vendor: vendorOf(row),
  startsAt: row.startsAt?.toISOString() ?? null,
  endsAt: row.endsAt?.toISOString() ?? null,
  status: row.status,
  hospitality: row.hospitality,
  travel: row.travel,
  files: files.map(toArtistFile),
  version: row.version,
});

/** One thing for the wedding's team. A check that was since taken away is no check of it. */
export const toProductionItem = (row: ProductionItemRow): ProductionItem => ({
  id: row.id,
  category: row.category,
  description: row.description,
  quantity: row.quantity,
  status: row.status,
  owner: row.ownerUserId && row.owner ? { id: row.ownerUserId, name: row.owner.name } : null,
  vendor: vendorOf(row),
  checkId: row.check?.deletedAt === null ? row.checklistItemId : null,
  readyBy: row.readyBy?.toISOString() ?? null,
  notes: row.notes,
  version: row.version,
});

/** A function as the pages of the day head their parts. */
export const toDayFunction = (row: WeddingFunctionRow): DayFunction => ({
  id: row.id,
  name: row.name,
  ...startOf(row),
  venue: venueNamed(row)?.name ?? null,
});

/** What stands on one function's part of the page. */
export interface FunctionParts {
  readonly artists: readonly ArtistRow[];
  readonly items: readonly ProductionItemRow[];
  readonly files: ReadonlyMap<string, readonly DocumentRow[]>;
  readonly checks: readonly { readonly id: string; readonly title: string }[];
}

export const toFunctionProduction = (
  row: WeddingFunctionRow,
  { artists, items, files, checks }: FunctionParts,
): FunctionProduction => ({
  function: toDayFunction(row),
  artists: artists
    .filter(({ functionId }) => functionId === row.id)
    .map((artist) => toArtist(artist, files.get(artist.id) ?? [])),
  items: items.filter(({ functionId }) => functionId === row.id).map(toProductionItem),
  checks: checks.map(({ id, title }) => ({ id, title })),
});
