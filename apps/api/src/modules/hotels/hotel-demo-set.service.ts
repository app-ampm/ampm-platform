import { Injectable } from "@nestjs/common";
import {
  demoSetBreach,
  errors,
  type DemoSetPlace,
  type HotelDemoSetHotel,
  type HotelDemoSetView,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { ConfigService } from "../admin/config/config.service.js";
import { HotelDemoSetRepository, type DemoHotelRow } from "./hotel-demo-set.repository.js";

/** A demo hotel and where it is: what the limits are checked against. */
interface DemoPlace extends DemoSetPlace {
  readonly hotelId: string;
}

/** The demo set as it stood before a write, taken under the lock. */
export type DemoSetSnapshot = readonly DemoPlace[];

function placeOf(row: DemoHotelRow): DemoPlace {
  return {
    hotelId: row.id,
    destinationId: row.destinationId,
    destinationName: row.destination.name,
  };
}

function toDemoSetHotel(row: DemoHotelRow): HotelDemoSetHotel {
  return {
    hotelId: row.id,
    name: row.name,
    status: row.status,
    destinationId: row.destinationId,
    destinationName: row.destination.name,
  };
}

/**
 * The demo set and its limits (Q3, D-207): the hotels a demo prospect sees, at most
 * `demo.catalogue.maxDestinations` destinations with `maxHotelsPerDestination` hotels each. The Demo
 * hotels sheet replaces the whole set at once; a single hotel edit, a new hotel and the spreadsheet import
 * check the set inside their own transaction through `snapshot` and `assertGrowthFits`. Only a write that
 * grows the demo is refused: taking hotels out is always allowed, so a set already over the limits (from
 * before them, or after the admin lowered them) can be brought back within them.
 */
@Injectable()
export class HotelDemoSetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repo: HotelDemoSetRepository,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async get(): Promise<HotelDemoSetView> {
    const [limits, rows] = await Promise.all([this.config.get("demo.catalogue"), this.repo.list()]);
    return { limits, hotels: rows.map(toDemoSetHotel) };
  }

  /**
   * Replaces the demo set with the hotels named: a hotel that does not exist (or is deleted) is a 404; a
   * set that breaks the limits is a 409 that says why. Each hotel that joins or leaves gets its own audit
   * row, as a profile edit of its demo flag would.
   */
  async replace(hotelIds: readonly string[], actorId: string): Promise<HotelDemoSetView> {
    const limits = await this.config.get("demo.catalogue");
    await this.prisma.$transaction(async (tx) => {
      await this.repo.lock(tx);
      const chosen = await this.repo.findLive(hotelIds, tx);
      if (chosen.length !== hotelIds.length) throw errors.notFound("No such hotel");
      const breach = demoSetBreach(chosen.map(placeOf), limits);
      if (breach) throw errors.conflict(breach);
      const current = new Set((await this.repo.list(tx)).map((row) => row.id));
      const wanted = new Set(hotelIds);
      const joining = hotelIds.filter((id) => !current.has(id));
      const leaving = [...current].filter((id) => !wanted.has(id));
      await this.repo.setDemoVisible(joining, true, actorId, tx);
      await this.repo.setDemoVisible(leaving, false, actorId, tx);
      await this.auditFlags(joining, true, tx);
      await this.auditFlags(leaving, false, tx);
    });
    return this.get();
  }

  /** The demo set before a write, under the lock that holds until the write's transaction ends. */
  async snapshot(tx: Prisma.TransactionClient): Promise<DemoSetSnapshot> {
    await this.repo.lock(tx);
    return (await this.repo.list(tx)).map(placeOf);
  }

  /**
   * After a write, inside its transaction: when the demo grew (a hotel joined it, or a demo hotel moved to
   * another destination) and now breaks the limits, refuses with a 409 that rolls the write back.
   */
  async assertGrowthFits(before: DemoSetSnapshot, tx: Prisma.TransactionClient): Promise<void> {
    const after = (await this.repo.list(tx)).map(placeOf);
    const grew = after.some(
      (place) =>
        !before.some(
          (was) => was.hotelId === place.hotelId && was.destinationId === place.destinationId,
        ),
    );
    if (!grew) return;
    const breach = demoSetBreach(after, await this.config.get("demo.catalogue"));
    if (breach) throw errors.conflict(breach);
  }

  private async auditFlags(
    hotelIds: readonly string[],
    demoVisible: boolean,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    for (const hotelId of hotelIds) {
      await this.audit.record(
        {
          action: "update",
          entityType: "hotel",
          entityId: hotelId,
          before: { demoVisible: !demoVisible },
          after: { demoVisible, changedFields: ["demoVisible"] },
          maskImages: false,
        },
        tx,
      );
    }
  }
}
