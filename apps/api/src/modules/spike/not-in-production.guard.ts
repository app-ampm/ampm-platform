import { Inject, Injectable, type CanActivate } from "@nestjs/common";
import { errors } from "@ampm/core";

import { ENV, type Env } from "../../env.js";

/**
 * Keeps a development trial out of production (D-247): there its routes answer the same 404 as a route
 * that does not exist. Everywhere else they work as before.
 *
 *   @UseGuards(NotInProductionGuard)
 */
@Injectable()
export class NotInProductionGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate(): boolean {
    if (this.env.NODE_ENV === "production") throw errors.notFound("Not found");
    return true;
  }
}
