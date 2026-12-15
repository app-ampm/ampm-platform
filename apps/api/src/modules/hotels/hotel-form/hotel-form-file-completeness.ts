import { isHotelFormSectionComplete } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import type { HotelFormFilesRepository } from "./hotel-form-files.repository.js";
import type { HotelFormSectionsRepository } from "./hotel-form-sections.repository.js";

/** The repositories a refresh reads and writes. */
export interface CompletenessStores {
  readonly files: HotelFormFilesRepository;
  readonly sections: HotelFormSectionsRepository;
}

/**
 * Brings the fact sheet section's stored completeness up to date after a fact sheet is kept or removed
 * (D-197 §4: the section needs its month and at least one kept fact sheet), in the caller's transaction
 * and under its request's lock, so the staff inbox reads what the draft counts.
 *
 * @example
 * await refreshFactSheetCompleteness({ files, sections }, requestId, tx);
 */
export async function refreshFactSheetCompleteness(
  stores: CompletenessStores,
  requestId: string,
  tx: Prisma.TransactionClient,
): Promise<void> {
  const row = await stores.sections.find(requestId, "fact_sheet_media", tx);
  if (row === null) return;
  const factSheets = await stores.files.countStoredFactSheets(requestId, tx);
  const isComplete = isHotelFormSectionComplete("fact_sheet_media", row.answers, row.noChanges, {
    factSheets,
  });
  await stores.sections.setComplete(requestId, "fact_sheet_media", isComplete, tx);
}
