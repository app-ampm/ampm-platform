import { Injectable } from "@nestjs/common";
import {
  errors,
  type ErrorDetail,
  type WeddingClientRecords,
  type WeddingProjectLinkChoice,
  type WeddingProjectLinkedCounts,
} from "@ampm/core";

import type { WeddingLink } from "../../db/wedding-link.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { EnquiryLinks } from "../consultancy/enquiry-links.service.js";
import { AgreementLinks } from "../crm/service-agreements/agreement-links.service.js";
import { SavedHotelLinks } from "../hotels/saved-hotel-links.service.js";

/** The ids of the account's records a wedding took, by kind. */
export interface LinkedRecords {
  readonly savedHotelIds: string[];
  readonly enquiryIds: string[];
  readonly serviceAgreementIds: string[];
  readonly bookingMilestones: number;
}

/**
 * How many of each kind that is.
 *
 * @example
 * linkedCounts({ savedHotelIds: ["a"], enquiryIds: [], serviceAgreementIds: [], bookingMilestones: 0 });
 */
export function linkedCounts(linked: LinkedRecords): WeddingProjectLinkedCounts {
  return {
    savedHotels: linked.savedHotelIds.length,
    enquiries: linked.enquiryIds.length,
    serviceAgreements: linked.serviceAgreementIds.length,
    bookingMilestones: linked.bookingMilestones,
  };
}

const TICKED = ["savedHotelIds", "enquiryIds", "serviceAgreementIds"] as const;

/**
 * One fault for each kind with a ticked record the wedding could not take, named under `field`.
 *
 * @example
 * linkFaults(request.link, linked, "link."); // [{ path: "link.savedHotelIds", message: "One of these …" }]
 */
export function linkFaults(
  choice: WeddingProjectLinkChoice | undefined,
  linked: LinkedRecords,
  field = "",
): ErrorDetail[] {
  if (!choice) return [];
  return TICKED.filter((kind) => !choice[kind].every((id) => linked[kind].includes(id))).map(
    (kind) => ({
      path: `${field}${kind}`,
      message: "One of these is on another wedding or is no longer there. Look again.",
    }),
  );
}

/**
 * A client's records with AMPM as a wedding takes them (GP-27): their saved hotels, hotel enquiries with
 * their booking steps, and agreements, each through the module that owns it. A new wedding takes them as it
 * is made (D-304), and one already there is given what came in later or was left out (D-347).
 */
@Injectable()
export class ClientRecords {
  constructor(
    private readonly savedHotels: SavedHotelLinks,
    private readonly enquiries: EnquiryLinks,
    private readonly agreements: AgreementLinks,
  ) {}

  /** Those of the account on no wedding yet, newest first: names and statuses, never an amount or a note. */
  async unlinked(accountId: string): Promise<WeddingClientRecords> {
    const [savedHotels, enquiries, serviceAgreements] = await Promise.all([
      this.savedHotels.unlinked(accountId),
      this.enquiries.unlinked(accountId),
      this.agreements.unlinked(accountId),
    ]);
    return { savedHotels, enquiries, serviceAgreements };
  }

  /**
   * Puts them on the wedding: those chosen, or every one on no wedding when nothing says which. One chosen
   * that is another client's, or on a wedding already, refuses them all (400), naming its kind.
   */
  async link(
    to: Omit<WeddingLink, "ids">,
    choice: WeddingProjectLinkChoice,
    tx: Prisma.TransactionClient,
  ): Promise<LinkedRecords> {
    const linked = await this.take(to, choice, tx);
    const faults = linkFaults(choice, linked);
    if (faults.length > 0) throw errors.validation(faults);
    return linked;
  }

  /** The same without refusing: what the wedding took, for a caller with faults of its own to name beside. */
  async take(
    to: Omit<WeddingLink, "ids">,
    choice: WeddingProjectLinkChoice | undefined,
    tx: Prisma.TransactionClient,
  ): Promise<LinkedRecords> {
    const savedHotelIds = await this.savedHotels.link({ ...to, ids: choice?.savedHotelIds }, tx);
    const { enquiryIds, bookingMilestones } = await this.enquiries.link(
      { ...to, ids: choice?.enquiryIds },
      tx,
    );
    const serviceAgreementIds = await this.agreements.link(
      { ...to, ids: choice?.serviceAgreementIds },
      tx,
    );
    return { savedHotelIds, enquiryIds, serviceAgreementIds, bookingMilestones };
  }
}
