import { Injectable } from "@nestjs/common";
import type { WeddingChangeFacts } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { ContractsRepository } from "../budget/contracts/contracts.repository.js";
import { EnquiryLinks } from "../consultancy/enquiry-links.service.js";
import { DesignsRepository } from "../designs/designs.repository.js";
import { WeddingFunctionsRepository } from "../functions/wedding-functions.repository.js";
import { GuestListRepository } from "../guests/guest-list.repository.js";
import { InvitationsRepository } from "../invitations/invitations.repository.js";
import { MenusRepository } from "../menus/menus.repository.js";
import { ChecksRepository } from "../readiness/checks.repository.js";
import { RoomingRepository } from "../rooms/board/rooming.repository.js";
import { RoomBlocksRepository } from "../rooms/room-blocks.repository.js";
import { ReviewTasks } from "../tasks/review-tasks.service.js";
import { RidesRepository } from "../travel/cars/rides.repository.js";
import { TravelRepository } from "../travel/travel.repository.js";
import { VendorOptionsRepository } from "../vendors/options/vendor-options.repository.js";
import { MilestonesRepository } from "../wedding-payments/milestones.repository.js";

/** One record a change touches, as a step of whoever looks after it; nobody does when `ownerId` is null. */
export interface TouchedWork {
  readonly ownerId: string | null;
  readonly title: string;
}

/** What of a wedding is asked for: all of it, or what one function or one line of the budget stands on. */
interface About {
  readonly projectId: string;
  readonly functionId?: string;
  readonly lineId?: string;
}

/**
 * What a large change of a wedding touches, record by record (permission-matrix §8, D-327): each module says
 * what is open of its own, and this one only which of them a kind of change reaches. New days reach everything;
 * another main hotel all but the payments, and of the functions those held at the old one; a function its own
 * tasks, its vendors, the contracts that pay for it, what is designed for it, the wedding's invitations, the guests
 * asked to it, what they are served and what has to be right before it (D-402); money the contract of its line and what the family has still to pay.
 */
@Injectable()
export class TouchedWorkFinder {
  constructor(
    private readonly functions: WeddingFunctionsRepository,
    private readonly tasks: ReviewTasks,
    private readonly contracts: ContractsRepository,
    private readonly milestones: MilestonesRepository,
    private readonly enquiries: EnquiryLinks,
    private readonly vendors: VendorOptionsRepository,
    private readonly designs: DesignsRepository,
    private readonly invitations: InvitationsRepository,
    private readonly guests: GuestListRepository,
    private readonly menus: MenusRepository,
    private readonly rooms: RoomBlocksRepository,
    private readonly rooming: RoomingRepository,
    private readonly travel: TravelRepository,
    private readonly rides: RidesRepository,
    private readonly checks: ChecksRepository,
  ) {}

  async of(
    projectId: string,
    facts: WeddingChangeFacts,
    tx: Prisma.TransactionClient,
  ): Promise<TouchedWork[]> {
    switch (facts.kind) {
      case "wedding_dates":
        return [
          ...(await this.standingFunctions(projectId, null, tx)),
          ...(await this.wholeWedding(projectId, tx)),
          ...(await this.unpaid(projectId, tx)),
        ];
      case "main_hotel":
        return [
          ...(facts.before ? await this.standingFunctions(projectId, facts.before.id, tx) : []),
          ...(await this.wholeWedding(projectId, tx)),
        ];
      case "function_date":
      case "function_venue": {
        const about = { projectId, functionId: facts.function.id };
        return [
          ...(await this.openTasks(about, tx)),
          ...(await this.chosenVendors(about, tx)),
          ...(await this.liveContracts(about, tx)),
          ...(await this.standingDesigns(about, tx)),
          ...(await this.standingInvitations(projectId, tx)),
          ...(await this.invitedGuests(about, tx)),
          ...(await this.standingMenus(about, tx)),
          ...(await this.functionChecks(about, tx)),
        ];
      }
      case "budget_line":
      case "client_request": {
        const about = { projectId, lineId: facts.line.id };
        return [...(await this.liveContracts(about, tx)), ...(await this.unpaid(projectId, tx))];
      }
      case "budget_total":
        return this.unpaid(projectId, tx);
    }
  }

  /** What new days and another hotel both reach. */
  private async wholeWedding(
    projectId: string,
    tx: Prisma.TransactionClient,
  ): Promise<TouchedWork[]> {
    const wedding = { projectId };
    return [
      ...(await this.openTasks(wedding, tx)),
      ...(await this.chosenVendors(wedding, tx)),
      ...(await this.liveContracts(wedding, tx)),
      ...(await this.standingDesigns(wedding, tx)),
      ...(await this.standingInvitations(projectId, tx)),
      ...(await this.invitedGuests(wedding, tx)),
      ...(await this.standingMenus(wedding, tx)),
      ...(await this.functionChecks(wedding, tx)),
      ...(await this.heldRooms(projectId, tx)),
      ...(await this.roomsGivenOut(projectId, tx)),
      ...(await this.plannedTravel(projectId, tx)),
      ...(await this.plannedRides(projectId, tx)),
      ...(await this.openEnquiries(projectId, tx)),
    ];
  }

  /** Nobody owns a function, so its look is whoever runs the wedding's. */
  private async standingFunctions(
    projectId: string,
    hotelId: string | null,
    tx: Prisma.TransactionClient,
  ): Promise<TouchedWork[]> {
    const names = await this.functions.standing(projectId, hotelId, tx);
    return names.map((name) => ({ ownerId: null, title: `Function: ${name}` }));
  }

  private async openTasks(
    { projectId, functionId }: About,
    tx: Prisma.TransactionClient,
  ): Promise<TouchedWork[]> {
    const rows = await this.tasks.openWork(projectId, functionId ?? null, tx);
    return rows.map(({ ownerUserId, title }) => ({ ownerId: ownerUserId, title }));
  }

  /** Whoever offered a vendor the family chose rings them about the new day or place. */
  private async chosenVendors(
    { projectId, functionId }: About,
    tx: Prisma.TransactionClient,
  ): Promise<TouchedWork[]> {
    const rows = await this.vendors.goingAhead(projectId, functionId ?? null, tx);
    return rows.map(({ createdBy, vendorName }) => ({
      ownerId: createdBy,
      title: `Vendor: ${vendorName}`,
    }));
  }

  private async liveContracts(about: About, tx: Prisma.TransactionClient): Promise<TouchedWork[]> {
    const rows = await this.contracts.live(about, tx);
    return rows.map(({ createdBy, title }) => ({
      ownerId: createdBy,
      title: `Contract: ${title}`,
    }));
  }

  /** A design has the day or the place in it, whether the family agreed to it or it is still being made. */
  private async standingDesigns(
    { projectId, functionId }: About,
    tx: Prisma.TransactionClient,
  ): Promise<TouchedWork[]> {
    const rows = await this.designs.standing(projectId, functionId ?? null, tx);
    return rows.map(({ ownerUserId, title }) => ({
      ownerId: ownerUserId,
      title: `Design: ${title}`,
    }));
  }

  /** An invitation says when and where to every guest, so a function's new day or place reaches it too. */
  private async standingInvitations(
    projectId: string,
    tx: Prisma.TransactionClient,
  ): Promise<TouchedWork[]> {
    const rows = await this.invitations.standing(projectId, tx);
    return rows.map(({ createdBy, title }) => ({
      ownerId: createdBy,
      title: `Invitation: ${title}`,
    }));
  }

  /** Whoever put most of the guests on the list looks at all of them, as one step. */
  private async invitedGuests(
    { projectId, functionId }: About,
    tx: Prisma.TransactionClient,
  ): Promise<TouchedWork[]> {
    const { guests, addedBy } = await this.guests.standing(projectId, functionId ?? null, tx);
    if (guests === 0) return [];
    return [
      { ownerId: addedBy, title: `Guest list: ${guests} ${guests === 1 ? "person" : "people"}` },
    ];
  }

  /** Another day or place may be another kitchen, or another number of plates. */
  private async standingMenus(
    { projectId, functionId }: About,
    tx: Prisma.TransactionClient,
  ): Promise<TouchedWork[]> {
    const rows = await this.menus.standing(projectId, functionId ?? null, tx);
    return rows.map(({ createdBy, title }) => ({ ownerId: createdBy, title: `Menu: ${title}` }));
  }

  /** A permit, a sound check or a weather plan is for one day and one place: whoever runs the wedding looks again. */
  private async functionChecks(
    { projectId, functionId }: About,
    tx: Prisma.TransactionClient,
  ): Promise<TouchedWork[]> {
    const rows = await this.checks.standing(projectId, functionId ?? null, tx);
    return rows.map(({ functionName, checks }) => ({
      ownerId: null,
      title: `Checks: ${checks} before the ${functionName}`,
    }));
  }

  /** Rooms are held for days and at a hotel, so new days or another main hotel reach them all. */
  private async heldRooms(projectId: string, tx: Prisma.TransactionClient): Promise<TouchedWork[]> {
    const rows = await this.rooms.standing(projectId, tx);
    return rows.map(({ rooms, hotelName, createdBy }) => ({
      ownerId: createdBy,
      title: `Rooms: ${rooms} at ${hotelName}`,
    }));
  }

  /** Whoever gave the rooms out looks at who sleeps where, and for which nights. */
  private async roomsGivenOut(
    projectId: string,
    tx: Prisma.TransactionClient,
  ): Promise<TouchedWork[]> {
    const rows = await this.rooming.standing(projectId, tx);
    return rows.map(({ rooms, allocatedBy }) => ({
      ownerId: allocatedBy,
      title: `Rooming: ${rooms} ${rooms === 1 ? "room" : "rooms"} given out`,
    }));
  }

  /** Guests booked their way for the old days, or to the old place. */
  private async plannedTravel(
    projectId: string,
    tx: Prisma.TransactionClient,
  ): Promise<TouchedWork[]> {
    const rows = await this.travel.standing(projectId, tx);
    return rows.map(({ journeys, createdBy }) => ({
      ownerId: createdBy,
      title: `Travel: ${journeys} ${journeys === 1 ? "journey" : "journeys"} of guests`,
    }));
  }

  /** Its cars go out on the days and to the place there were. */
  private async plannedRides(
    projectId: string,
    tx: Prisma.TransactionClient,
  ): Promise<TouchedWork[]> {
    const rows = await this.rides.standing(projectId, tx);
    return rows.map(({ rides, createdBy }) => ({
      ownerId: createdBy,
      title: `Cars: ${rides} ${rides === 1 ? "ride" : "rides"} for guests`,
    }));
  }

  private async openEnquiries(
    projectId: string,
    tx: Prisma.TransactionClient,
  ): Promise<TouchedWork[]> {
    const rows = await this.enquiries.openOn(projectId, tx);
    return rows.map(({ assignedUserId, hotelName }) => ({
      ownerId: assignedUserId,
      title: `Hotel enquiry: ${hotelName}`,
    }));
  }

  private async unpaid(projectId: string, tx: Prisma.TransactionClient): Promise<TouchedWork[]> {
    const rows = await this.milestones.unpaid(projectId, tx);
    return rows.map(({ createdBy, name }) => ({ ownerId: createdBy, title: `Payment: ${name}` }));
  }
}
