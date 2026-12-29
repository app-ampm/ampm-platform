import { Module } from "@nestjs/common";

import { ActivationService } from "../../identity/activation.service.js";
import { DevLoginService } from "../../identity/dev-login.service.js";
import { DevOtpService } from "../../identity/dev-otp.service.js";
import { IdentityModule } from "../../identity/identity.module.js";
import { PolicyModule } from "../../policy/policy.module.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { ActivationController } from "./activation.controller.js";
import { ClientActivationService } from "./client-activation.service.js";
import { ClientCodes } from "./client-codes.service.js";
import { ClientLoginsRepository } from "./client-logins.repository.js";
import { ClientSignInController } from "./client-sign-in.controller.js";
import { ClientSignInService } from "./client-sign-in.service.js";
import { CodeAgain } from "./code-again.service.js";
import { CredentialsRepository } from "./credentials.repository.js";
import { DemoEntryService } from "./demo-entry.service.js";
import { PasswordResetService } from "./password-reset.service.js";
import { NewDeviceNotices } from "./new-device-notice.service.js";
import { SignInGrants } from "./sign-in-grant.js";
import { UserDevicesRepository } from "./user-devices.repository.js";
import { SignInController } from "./sign-in.controller.js";
import { StaffActivationService } from "./staff-activation.service.js";
import { StaffSignInLength } from "./staff-sign-in-length.service.js";
import { StaffSignInService } from "./staff-sign-in.service.js";

/**
 * The auth flows the API owns (Module A): AMPM's own staff sign-in, activation and password reset
 * (D-142), client sign-in and activation by a one-time code (D-147), the way into a demo (D-442), the link-on-activate the dev provider
 * still uses (feature 5.2), and the dev-only local sign-in (feature TW-11 demo). IdentityModule provides the
 * identity adapter, the sign-in keys and AuthTokenService; PolicyModule the sessions and the rate-limit
 * store; NotificationModule the reset email and the codes' messages; PrismaService and the ENV are global.
 */
@Module({
  imports: [IdentityModule, PolicyModule, ConfigModule, NotificationModule],
  controllers: [ActivationController, SignInController, ClientSignInController],
  providers: [
    ActivationService,
    ClientCodes,
    ClientLoginsRepository,
    DemoEntryService,
    ClientSignInService,
    ClientActivationService,
    DevLoginService,
    DevOtpService,
    CredentialsRepository,
    StaffSignInService,
    StaffSignInLength,
    StaffActivationService,
    PasswordResetService,
    SignInGrants,
    NewDeviceNotices,
    UserDevicesRepository,
    CodeAgain,
  ],
  // The Developer page asks for the code once more before it changes a key (D-436), and the team's pages before they
  // change what a colleague may open or how they sign in (D-447).
  exports: [CodeAgain],
})
export class AuthModule {}
