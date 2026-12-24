import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";

/**
 * A minimal, dependency-light read of a hotel enquiry's owning account, wedding and holder, exposed for Module B's
 * agreement notices and its service-agreement create-time ownership check (api.md: never trust a client-supplied identifier for
 * ownership — look it up and compare). Exposing it as a consultancy-domain SERVICE keeps the
 * service-agreements module off the `hotel_enquiries` table itself (respecting the module boundary),
 * and keeping this service's only dependency the @Global PrismaService (never EnquiriesService) means
 * Module B can use it without a cycle — the consultancy enquiry service already calls
 * ServiceAgreementsService for the AC-05.7 chargeable gate.
 */
@Injectable()
export class EnquiryLookupService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Whose a live (non-soft-deleted) enquiry is, and the wedding it is for (D-347); null when there is no
   * such enquiry.
   */
  async ownerOf(
    enquiryId: string,
  ): Promise<{ readonly accountId: string; readonly projectId: string | null } | null> {
    return this.prisma.hotelEnquiry.findFirst({
      where: { id: enquiryId, deletedAt: null },
      select: { accountId: true, projectId: true },
    });
  }

  /** The active staff member who holds a live enquiry, or null when no one does (D-265). */
  async activeHolderOf(enquiryId: string): Promise<string | null> {
    const row = await this.prisma.hotelEnquiry.findFirst({
      where: { id: enquiryId, deletedAt: null },
      select: { assignedUserId: true },
    });
    if (!row?.assignedUserId) return null;
    const holder = await this.prisma.user.findFirst({
      where: { id: row.assignedUserId, userType: "staff", status: "active", deletedAt: null },
      select: { id: true },
    });
    return holder ? holder.id : null;
  }
}
