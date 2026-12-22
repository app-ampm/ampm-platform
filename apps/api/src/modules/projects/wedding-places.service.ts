import { Injectable } from "@nestjs/common";
import { errors, type WeddingPlaces } from "@ampm/core";
import { can } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { HOTEL_CONTACTS_READ } from "../hotels/hotel-audience.js";
import { SavedHotelLinks } from "../hotels/saved-hotel-links.service.js";
import { WeddingHotelsRepository } from "./wedding-hotels.repository.js";
import { mainFirst, toExternalVenue, toWeddingHotel } from "./wedding-places.view.js";
import { WeddingProjectsRepository } from "./wedding-projects.repository.js";
import { WeddingVenuesRepository } from "./wedding-venues.repository.js";

/** The row "Project hotels and external venues" of permission-matrix §5.5. */
export const WEDDING_PLACES = "projects.project_hotels_external_venues";

/**
 * Where a wedding happens, as staff read it (TW-33, D-311): its hotels and the venues outside them. A
 * contact is sent only to a reader who may see it on this wedding. A hotel's follow the hotel contacts'
 * own row, so a Hospitality Lead gets those of the weddings they are on and no others. A venue's follow
 * the right to change it, which is whom §4 names (RESTRICTED-CONTACT): the creative, vendor and guest
 * teams read the venue without it.
 */
@Injectable()
export class WeddingPlacesService {
  constructor(
    private readonly weddings: WeddingProjectsRepository,
    private readonly hotels: WeddingHotelsRepository,
    private readonly venues: WeddingVenuesRepository,
    private readonly catalogue: SavedHotelLinks,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<WeddingPlaces> {
    if (!(await this.weddings.find(principal, access.scope, projectId))) throw errors.notFound();
    return this.view(principal, projectId);
  }

  /** Refuses a change to a wedding out of the caller's reach (404), or to one that is closed (409). */
  async requireOpen(principal: Principal, access: Access, projectId: string): Promise<void> {
    const wedding = await this.weddings.find(principal, access.scope, projectId);
    if (!wedding) throw errors.notFound();
    if (wedding.status === "closed") throw errors.conflict("This wedding is closed");
  }

  /** The places as they stand, for a caller already shown to reach the wedding. */
  async view(principal: Principal, projectId: string): Promise<WeddingPlaces> {
    const may = (key: string) => can(toPolicyPrincipal(principal), key, { projectId });
    const [hotels, venues] = await Promise.all([
      this.hotels.list(projectId),
      this.venues.list(projectId),
    ]);
    const contacts = may(HOTEL_CONTACTS_READ)
      ? await this.catalogue.contactsOf(hotels.map(({ hotel }) => hotel.id))
      : null;
    const showContact = may(`${WEDDING_PLACES}.update`);
    return {
      hotels: mainFirst(hotels).map((row) =>
        toWeddingHotel(row, contacts ? (contacts.get(row.hotel.id) ?? []) : undefined),
      ),
      venues: venues.map((row) => toExternalVenue(row, { showContact })),
    };
  }
}
