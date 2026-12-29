import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module.js";
import { AccessChanges } from "./access-changes.js";
import { NotificationModule } from "./notification/notification.module.js";

/** The code and the notices that go with a change of a colleague's roles or sign-in (D-447), for the two surfaces that make one. */
@Module({
  imports: [AuthModule, NotificationModule],
  providers: [AccessChanges],
  exports: [AccessChanges],
})
export class AccessChangesModule {}
