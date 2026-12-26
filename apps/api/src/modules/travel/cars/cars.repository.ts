import { Injectable } from "@nestjs/common";
import { type CarRequest } from "@ampm/core";

import { newId } from "../../../db/new-id.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const CAR = {
  ...{ id: true, name: true, seatCapacity: true, registrationNumber: true },
  ...{ driverName: true, driverPhone: true },
} as const satisfies Prisma.VehicleSelect;

export type CarRow = Prisma.VehicleGetPayload<{ select: typeof CAR }>;

const toStore = ({ seats, registration, ...rest }: CarRequest) => ({
  ...rest,
  seatCapacity: seats,
  registrationNumber: registration,
});

/** Queries on `vehicles`. The caller has shown that it reaches the wedding. */
@Injectable()
export class CarsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(projectId: string, tx: Tx = this.prisma): Promise<CarRow[]> {
    return tx.vehicle.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: CAR,
    });
  }

  async add(projectId: string, car: CarRequest, actorId: string, tx: Tx): Promise<string> {
    const id = newId();
    await tx.vehicle.create({ data: { id, projectId, ...toStore(car), createdBy: actorId } });
    return id;
  }

  async update(id: string, car: CarRequest, actorId: string, tx: Tx): Promise<void> {
    await tx.vehicle.update({ where: { id }, data: { ...toStore(car), updatedBy: actorId } });
  }

  async remove(id: string, actorId: string, tx: Tx): Promise<void> {
    const data = { deletedAt: new Date(), updatedBy: actorId };
    await tx.vehicle.update({ where: { id }, data });
  }
}
