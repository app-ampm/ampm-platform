import { Injectable } from "@nestjs/common";
import { errors, formatDayRange, type ErrorDetail } from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { SavedHotelLinks } from "../hotels/saved-hotel-links.service.js";
import type { LockedWedding } from "../projects/wedding-hotels.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { FunctionTypesRepository } from "./function-types.repository.js";

/** The parts of a function that name something else, or a day; a part left out is not checked. */
export interface FunctionParts {
  readonly functionTypeId?: string | undefined;
  readonly functionDate?: string | undefined;
  readonly hotelVenueId?: string | null | undefined;
  readonly externalVenueId?: string | null | undefined;
}

/** The wedding a function is on, held by the transaction that writes it. */
export interface HeldWedding {
  readonly projectId: string;
  readonly wedding: LockedWedding;
  readonly tx: Prisma.TransactionClient;
}

/**
 * The checks on what a function names: a kind in use, a day of the wedding once its dates are settled, and a
 * venue in one of its hotels or on its own list. Each answers with the field and the words to put beside it,
 * and a request with several faults hears of them all at once.
 */
@Injectable()
export class FunctionChecks {
  constructor(
    private readonly types: FunctionTypesRepository,
    private readonly records: WeddingRecords,
    private readonly hotels: SavedHotelLinks,
  ) {}

  /** Refuses the request (400) naming every part that does not hold. */
  async assert(held: HeldWedding, parts: FunctionParts): Promise<void> {
    const found = [
      await this.type(parts.functionTypeId),
      dayOf(held.wedding, parts.functionDate),
      await this.hotelVenue(held, parts.hotelVenueId),
      await this.externalVenue(held, parts.externalVenueId),
    ];
    const faults = found.filter((fault): fault is ErrorDetail => fault !== null);
    if (faults.length > 0) throw errors.validation(faults);
  }

  private async type(id: string | undefined): Promise<ErrorDetail | null> {
    if (id === undefined || (await this.types.isInUse(id))) return null;
    return { path: "functionTypeId", message: "Choose a kind of function" };
  }

  private async hotelVenue(
    { projectId, tx }: HeldWedding,
    id: string | null | undefined,
  ): Promise<ErrorDetail | null> {
    if (!id) return null;
    const hotelId = await this.hotels.hotelOfVenue(id);
    if (hotelId && (await this.records.hasHotel(projectId, hotelId, tx))) return null;
    return { path: "hotelVenueId", message: "Choose a venue in one of this wedding's hotels" };
  }

  private async externalVenue(
    { projectId, tx }: HeldWedding,
    id: string | null | undefined,
  ): Promise<ErrorDetail | null> {
    if (!id || (await this.records.hasVenue(projectId, id, tx))) return null;
    return { path: "externalVenueId", message: "Choose one of this wedding's venues" };
  }
}

/** While the wedding's dates are tentative its functions may be on any day; settled, on one of its own. */
function dayOf(wedding: LockedWedding, day: string | undefined): ErrorDetail | null {
  if (day === undefined || wedding.datesTentative) return null;
  const [from, to] = [isoDay(wedding.dateFrom), isoDay(wedding.dateTo)];
  if (day >= from && day <= to) return null;
  return {
    path: "functionDate",
    message: `Choose a day of the wedding: ${formatDayRange(from, to)}`,
  };
}
