import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { AuthModule } from "../auth/auth.module.js";
import { DeveloperController } from "./developer.controller.js";
import { DeveloperNotices } from "./developer-notices.js";
import { FailuresRepository } from "./failures.repository.js";
import { FailuresService } from "./failures.service.js";
import { PhoneAppsService } from "./phone-apps.service.js";
import { ProviderKeyTry } from "./provider-key-try.js";
import { ProviderKeysService } from "./provider-keys.service.js";
import { UpdatesRepository } from "./updates.repository.js";
import { UpdatesService } from "./updates.service.js";

/**
 * Module A: the Developer page (D-436, D-437, D-452). It owns `update_jobs` and `server_reports`, which it shares with the helper
 * on the server (deploy/update_helper); the providers' keys are common/provider-keys', which lays them over the settings.
 */
@Module({
  imports: [PolicyModule, AuthModule, NotificationModule],
  controllers: [DeveloperController],
  providers: [
    UpdatesRepository,
    UpdatesService,
    PhoneAppsService,
    DeveloperNotices,
    ProviderKeyTry,
    ProviderKeysService,
    FailuresRepository,
    FailuresService,
  ],
})
export class DeveloperModule {}
