import { Controller, Delete, Get, HttpCode, Post, Put, UseGuards } from "@nestjs/common";
import {
  carRequest,
  driversSheetRequest,
  rideRequest,
  uuid,
  type CarRequest,
  type DriversSheetFile,
  type DriversSheetRequest,
  type RideRequest,
  type WeddingCars,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../../common/request-context.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import type { Principal } from "../../../policy/principal.types.js";
import { CARS, MANIFEST } from "../travel-keys.js";
import { Cars, type CarAt } from "./cars.service.js";
import { DriversSheets } from "./drivers-sheet.service.js";
import { Rides, type RideAt } from "./rides.service.js";
import { WeddingCarsService } from "./wedding-cars.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const carParam = z.object({ projectId: uuid, carId: uuid });
const rideParam = z.object({ projectId: uuid, rideId: uuid });

const HERE = { projectParam: "projectId" } as const;

/**
 * The cars of a wedding and who rides in them (TW-56, permission-matrix §5.11, D-388), behind the `guests` switch. Every
 * write answers with all of them, since a ride may take people from another.
 */
@Controller("projects-admin/weddings/:projectId/cars")
@UseGuards(GuestsFeatureGuard)
export class CarsController {
  constructor(
    private readonly all: WeddingCarsService,
    private readonly cars: Cars,
    private readonly rides: Rides,
    private readonly sheets: DriversSheets,
  ) {}

  @Get()
  @RequirePermission(`${CARS}.read`, HERE)
  read(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingCars> {
    return this.all.read(principal, access, projectId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${CARS}.create`, HERE)
  @SelfAudited()
  add(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(carRequest) body: CarRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingCars> {
    return this.cars.add(principal, access, projectId, body);
  }

  /** A day of the cars as a PDF for the drivers: a manifest (§5.16), for whoever may take one out of AMPM. */
  @Post("drivers-sheet")
  @HttpCode(200)
  @RequirePermission(`${MANIFEST}.export`, HERE)
  @SelfAudited()
  driversSheet(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(driversSheetRequest) { date }: DriversSheetRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DriversSheetFile> {
    return this.sheets.take(principal, access, projectId, date);
  }

  @Post("rides")
  @HttpCode(201)
  @RequirePermission(`${CARS}.create`, HERE)
  @SelfAudited()
  addRide(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(rideRequest) body: RideRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingCars> {
    return this.rides.add(principal, access, projectId, body);
  }

  @Put("rides/:rideId")
  @RequirePermission(`${CARS}.update`, HERE)
  @SelfAudited()
  updateRide(
    @ZodParams(rideParam) at: RideAt,
    @ZodBody(rideRequest) body: RideRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingCars> {
    return this.rides.update(principal, access, at, body);
  }

  @Delete("rides/:rideId")
  @RequirePermission(`${CARS}.delete`, HERE)
  @SelfAudited()
  removeRide(
    @ZodParams(rideParam) at: RideAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingCars> {
    return this.rides.remove(principal, access, at);
  }

  @Put(":carId")
  @RequirePermission(`${CARS}.update`, HERE)
  @SelfAudited()
  update(
    @ZodParams(carParam) at: CarAt,
    @ZodBody(carRequest) body: CarRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingCars> {
    return this.cars.update(principal, access, at, body);
  }

  @Delete(":carId")
  @RequirePermission(`${CARS}.delete`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(carParam) at: CarAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingCars> {
    return this.cars.remove(principal, access, at);
  }
}
