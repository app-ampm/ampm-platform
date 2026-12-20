import { Inject, Injectable } from "@nestjs/common";
import { errors, pushDeviceState, type PushDeviceState, type RegisterPushDevice } from "@ampm/core";

import { requestContext } from "../../../common/request-context.js";
import type { Principal } from "../../../policy/principal.types.js";
import { NOTIFICATION_ADAPTERS, type NotificationAdapters } from "./notification.adapter.js";
import { ownInboxReader } from "./own-inbox-access.js";
import { PushDevicesRepository } from "./push-devices.repository.js";

interface SignedInPhone {
  readonly userId: string;
  readonly sessionId: string;
}

/**
 * The phone a person is signed in on, registered for their pushes or not (W8 slice 8c, D-245). Whoever
 * may read their own inbox may have it pushed. The phone is known by the session of the request, never
 * by anything the app claims, so signing out forgets exactly that phone.
 */
@Injectable()
export class PushDeviceService {
  constructor(
    private readonly devices: PushDevicesRepository,
    @Inject(NOTIFICATION_ADAPTERS) private readonly adapters: NotificationAdapters,
  ) {}

  async state(principal: Principal): Promise<PushDeviceState> {
    const { userId, sessionId } = await this.phone(principal);
    return pushDeviceState.parse({
      available: this.adapters.isLive("push"),
      registered: await this.devices.isRegistered(userId, sessionId),
    });
  }

  async register(
    principal: Principal,
    body: RegisterPushDevice,
    now: Date = new Date(),
  ): Promise<PushDeviceState> {
    const phone = await this.phone(principal);
    if (!this.adapters.isLive("push")) {
      throw errors.conflict("Notifications on this phone are not available yet");
    }
    await this.devices.register({ ...phone, token: body.token, platform: body.platform }, now);
    return this.state(principal);
  }

  async remove(principal: Principal): Promise<PushDeviceState> {
    const { userId, sessionId } = await this.phone(principal);
    await this.devices.remove(userId, sessionId);
    return this.state(principal);
  }

  private async phone(principal: Principal): Promise<SignedInPhone> {
    const userId = ownInboxReader(principal);
    const tokenId = requestContext.get()?.tokenId;
    const sessionId = tokenId ? await this.devices.sessionId(tokenId) : null;
    if (!sessionId) throw errors.unauthenticated("This session has ended");
    return { userId, sessionId };
  }
}
