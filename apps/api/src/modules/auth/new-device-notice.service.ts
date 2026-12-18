import { createHash, randomBytes } from "node:crypto";

import { Injectable } from "@nestjs/common";
import { describeUserAgent } from "@ampm/core";

import { istDateTime } from "../../common/ist-time.js";
import { AppLogger } from "../../common/logger.service.js";
import { requestContext } from "../../common/request-context.js";
import { NotificationService } from "../admin/notification/notification.service.js";
import { UserDevicesRepository } from "./user-devices.repository.js";

/** Whom a notice goes to: the account, its kind (the advice differs) and its name. */
export interface DeviceNoticeUser {
  readonly id: string;
  readonly name: string;
  readonly userType: "staff" | "client" | "demo";
}

/** What to do if the sign-in was not theirs: staff hold a password, clients only their phone. */
const ADVICE = {
  staff:
    "reset your password straight away with Forgot password on the sign-in page, and tell the Super Admin.",
  client: "contact AMPM straight away so we can secure your account.",
} as const;

/**
 * The new-device sign-in notice (D-232, AC-17.8). Every completed sign-in records the device it came
 * from: the id the app sent, or, when it sent none, a new one handed back in the answer for the app to
 * keep (IssuedDeviceIdInterceptor). The first device of an account is recorded quietly; any later one
 * the account has not used emails the person (the mandatory Account and security topic). A failure here
 * is logged, never refused: the person is already signed in, and a missed notice must not lock them out.
 */
@Injectable()
export class NewDeviceNotices {
  constructor(
    private readonly devices: UserDevicesRepository,
    private readonly notifications: NotificationService,
    private readonly logger: AppLogger,
  ) {}

  async signedIn(user: DeviceNoticeUser, now: Date): Promise<void> {
    const store = requestContext.get();
    if (!store) return;
    const id = store.deviceId ?? randomBytes(32).toString("base64url");
    if (!store.deviceId) store.issuedDeviceId = id;
    try {
      const hash = createHash("sha256").update(id).digest("hex");
      const device = describeUserAgent(store.userAgent);
      if ((await this.devices.sight(user.id, hash, device, now)) !== "new") return;
      await this.notifications.queue({
        recipientType: "user",
        recipientId: user.id,
        channel: "email",
        eventType: "auth.new_device",
        templateKey: "auth.new_device",
        entityType: "user",
        entityId: user.id,
        variables: {
          name: user.name,
          device,
          when: istDateTime(now),
          advice: user.userType === "staff" ? ADVICE.staff : ADVICE.client,
        },
      });
    } catch (error: unknown) {
      this.logger.warn("auth.new_device_notice_failed", { error: String(error) });
    }
  }
}
