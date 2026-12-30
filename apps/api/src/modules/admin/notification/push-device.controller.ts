import { Controller, Delete, Get, Put } from "@nestjs/common";
import { registerPushDevice, type PushDeviceState, type RegisterPushDevice } from "@ampm/core";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../../common/rate-limit/route-limits.js";
import { ZodBody } from "../../../common/zod.js";
import { AuditExempt, CallerChecked, CurrentPrincipal } from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { PushDeviceService } from "./push-device.service.js";

/** Which of one's own phones hears one's own notices changes nothing anyone else sees. */
const OWN_PHONE =
  "the caller's own phone turned on or off for their own notices; the row is the record, not a §9 action";

/**
 * `/me/push-device`: whether the phone the person is signed in on gets their notices as pushes (D-245),
 * for staff, clients and demo prospects. Authenticated but not @RequirePermission, as the own inbox: the
 * service decides per principal type and every refusal is a 404.
 */
@Controller("me/push-device")
@RateLimit(CLIENT_READS)
@CallerChecked("everybody signed in, about the phone they are on: the caller's id and session")
export class PushDeviceController {
  constructor(private readonly phones: PushDeviceService) {}

  @Get()
  state(@CurrentPrincipal() principal: Principal): Promise<PushDeviceState> {
    return this.phones.state(principal);
  }

  @Put()
  @RateLimit(CLIENT_WRITES)
  @AuditExempt(OWN_PHONE)
  register(
    @ZodBody(registerPushDevice) body: RegisterPushDevice,
    @CurrentPrincipal() principal: Principal,
  ): Promise<PushDeviceState> {
    return this.phones.register(principal, body);
  }

  @Delete()
  @RateLimit(CLIENT_WRITES)
  @AuditExempt(OWN_PHONE)
  remove(@CurrentPrincipal() principal: Principal): Promise<PushDeviceState> {
    return this.phones.remove(principal);
  }
}
