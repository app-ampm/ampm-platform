import { randomUUID } from "node:crypto";

import { BookingMilestonesRepository } from "../src/modules/consultancy/booking-milestones.repository.js";
import { EnquiriesRepository } from "../src/modules/consultancy/enquiries.repository.js";
import { ProposalsRepository } from "../src/modules/consultancy/proposals.repository.js";
import { SiteVisitsRepository } from "../src/modules/consultancy/site-visits.repository.js";
import { HotelInfoRequestsRepository } from "../src/modules/hotels/hotel-info-requests.repository.js";
import { HotelIntakeContributorsRepository } from "../src/modules/hotels/hotel-intake/hotel-intake-contributors.repository.js";
import { HotelsAdminRepository } from "../src/modules/hotels/hotels-admin.repository.js";
import { HotelsRepository } from "../src/modules/hotels/hotels.repository.js";
import { SavedHotelsStaffRepository } from "../src/modules/hotels/saved-hotels-staff.repository.js";
import { MediaRepository } from "../src/modules/media/media.repository.js";
import { day, GONE, newest, wedding, type ListCase, type ListGround } from "./list-cases.js";

/** The catalogue as the team and the families read it, and what is kept of its hotels. */
function catalogue(ground: ListGround): ListCase[] {
  const { prisma, tag, userId, accountId, destinationId, hotelId } = ground;
  const hotels = new HotelsRepository(prisma);
  const reach = { hotelReach: ["all_hotels" as const], userId };
  const hotel = (name: string, more: object = {}) =>
    prisma.hotel.create({
      data: { destinationId, name, slug: randomUUID(), status: "active", ...more },
    });
  const leave = (id: string) => prisma.hotel.update({ where: { id }, data: GONE });
  const saved = async (place: number) => {
    const { id } = await hotel(`${tag} saved ${place}`);
    const data = { accountId, hotelId: id, savedByUserId: userId, createdAt: newest(place) };
    return prisma.savedHotel.create({ data });
  };
  const unsave = (id: string) => prisma.savedHotel.update({ where: { id }, data: GONE });
  const sorted = (sort: "name" | "recently_verified") => ({ sort, savedAccountId: null });
  return [
    {
      name: "the team's hotels",
      make: (place) => hotel(`${tag} team ${place}`),
      read: ({ limit, cursor }) =>
        new HotelsAdminRepository(prisma).list({ q: `${tag} team` }, limit, cursor),
      leave,
    },
    {
      name: "the hotels by name",
      make: (place) => hotel(`${tag} name ${place}`),
      read: (page) => hotels.list(reach, { q: `${tag} name`, ...page }, sorted("name")),
      leave,
    },
    {
      name: "the hotels last verified",
      make: (place) =>
        hotel(`${tag} verified ${place}`, place < 2 ? { lastVerifiedAt: newest(place) } : {}),
      read: (page) =>
        hotels.list(reach, { q: `${tag} verified`, ...page }, sorted("recently_verified")),
      leave,
    },
    {
      name: "a family's saved hotels",
      make: saved,
      read: (page) => hotels.listSaved(accountId, page),
      leave: unsave,
    },
    {
      name: "the saved hotels as the team reads them",
      make: saved,
      read: (page) =>
        new SavedHotelsStaffRepository(prisma).list(
          { where: { deletedAt: null } },
          { accountId, ...page },
        ),
      leave: unsave,
    },
    {
      name: "a hotel's photos",
      make: (place) =>
        prisma.mediaAsset.create({
          data: {
            ownerType: "hotel",
            ownerId: hotelId,
            kind: "image",
            storageKey: randomUUID(),
            mimeType: "image/webp",
            sizeBytes: 1,
            uploadedBy: userId,
            sortOrder: place < 2 ? place : null,
          },
        }),
      read: (page) =>
        new MediaRepository(prisma).listByOwner("hotel", hotelId, {
          ownerType: "hotel",
          ownerId: hotelId,
          ...page,
        }),
      leave: (id) => prisma.mediaAsset.update({ where: { id }, data: GONE }),
    },
  ];
}

/** What hangs on an enquiry. */
function enquiries(ground: ListGround): ListCase[] {
  const { prisma, tag, accountId, destinationId, hotelId, enquiryId, userId } = ground;
  const at = (place: number) => ({ createdAt: newest(place) });
  let version = 0;
  return [
    {
      name: "a family's enquiries",
      // A family asks a hotel once at a time, so each enquiry has a hotel of its own.
      make: async (place) => {
        const hotel = await prisma.hotel.create({
          data: { destinationId, name: `${tag} asked ${place}`, slug: randomUUID() },
        });
        return prisma.hotelEnquiry.create({
          data: {
            accountId,
            hotelId: hotel.id,
            requestedByUserId: userId,
            guestEstimate: 100,
            status: "submitted",
            ...wedding(place),
            ...at(place),
          },
        });
      },
      read: (page) =>
        new EnquiriesRepository(prisma).listForAccount(accountId, { status: "submitted", ...page }),
      leave: (id) => prisma.hotelEnquiry.update({ where: { id }, data: { status: "closed" } }),
    },
    {
      name: "an enquiry's proposals",
      make: (place) =>
        prisma.hotelProposal.create({
          data: {
            enquiryId,
            hotelId,
            versionNumber: ++version,
            clientTotalAmount: 1,
            internalTotalAmount: 1,
            status: "shared",
            ...at(place),
          },
        }),
      read: (page) => new ProposalsRepository(prisma).listForEnquiry(enquiryId, page),
      leave: (id) => prisma.hotelProposal.update({ where: { id }, data: GONE }),
    },
    {
      name: "an enquiry's visits",
      make: (place) =>
        prisma.siteVisit.create({ data: { enquiryId, hotelId, scheduledAt: newest(place) } }),
      read: (page) => new SiteVisitsRepository(prisma).listForEnquiry(enquiryId, page),
      leave: (id) => prisma.siteVisit.update({ where: { id }, data: GONE }),
    },
    {
      name: "an enquiry's steps to the booking",
      make: (place) =>
        prisma.bookingMilestone.create({
          data: { enquiryId, milestoneType: "hold_placed", createdAt: day(place) },
        }),
      read: (page) => new BookingMilestonesRepository(prisma).listForEnquiry(enquiryId, page),
      leave: (id) => prisma.bookingMilestone.update({ where: { id }, data: GONE }),
    },
  ];
}

/** The hotel form's requests, and who filled them in. */
function forms({ prisma, tag, hotelId }: ListGround): ListCase[] {
  const request = (place: number) =>
    prisma.hotelInfoRequest.create({
      data: {
        reference: randomUUID().slice(0, 30),
        kind: "refresh",
        target: "existing",
        hotelId,
        status: "revoked",
        expiresAt: day(99),
        tokenHash: randomUUID(),
        linkIssuedAt: day(0),
        createdAt: newest(place),
      },
    });
  const people = new HotelIntakeContributorsRepository(prisma);
  return [
    {
      name: "a hotel's forms",
      make: request,
      read: ({ limit, cursor }) =>
        new HotelInfoRequestsRepository(prisma).listForHotel(hotelId, limit, cursor),
      leave: (id) => prisma.hotelInfoRequest.update({ where: { id }, data: GONE }),
    },
    {
      name: "the people who filled in a form",
      byId: "newest first",
      make: async (place) => {
        // Long before the forms of the list above, which are the same hotel's.
        const { id: requestId } = await request(99);
        return prisma.hotelInfoRequestPerson.create({
          data: {
            requestId,
            fullName: `${tag} person ${place}`,
            designation: "Sales",
            phone: "+910000000000",
            codeEnteredAt: day(0),
            codeDelivery: "screen",
          },
        });
      },
      read: async ({ limit, cursor }) => {
        const found = await people.search(`${tag} person`, limit, cursor);
        const rows = found.slice(0, limit);
        return { rows, nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
      },
      leave: (id) => prisma.hotelInfoRequestPerson.update({ where: { id }, data: GONE }),
    },
  ];
}

/** Every list of Hotel Discovery that Prisma reads in pages. */
export const hotelLists = (ground: ListGround): ListCase[] => [
  ...catalogue(ground),
  ...enquiries(ground),
  ...forms(ground),
];
