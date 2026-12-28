import { Inject, Injectable } from "@nestjs/common";
import type { PhoneApps } from "@ampm/core";

import { ENV, type Env } from "../../env.js";
import type { Principal } from "../../policy/principal.types.js";
import { askExpo, EXPO_CHANNEL, EXPO_PROJECT, expoToken } from "./expo.js";
import { PHONES_QUERY, toPhoneApps } from "./phone-apps.view.js";
import { superAdminOnly } from "./super-admin-only.js";

/** Several looks at the page ask Expo once. */
const HOLDS_MS = 30_000;

/** The apps on phones as Expo has them (D-437): what was made last, and the update they took. */
@Injectable()
export class PhoneAppsService {
  private last: {
    readonly token: string;
    readonly until: number;
    readonly apps: PhoneApps;
  } | null = null;

  constructor(@Inject(ENV) private readonly env: Env) {}

  async read(principal: Principal, now: number = Date.now()): Promise<PhoneApps> {
    superAdminOnly(principal);
    const token = expoToken(this.env);
    if (token && this.last?.token === token && now < this.last.until) return this.last.apps;
    const apps = await this.ask(token);
    if (token && apps.state === "known") this.last = { token, until: now + HOLDS_MS, apps };
    return apps;
  }

  private async ask(token: string | null): Promise<PhoneApps> {
    const names = { name: EXPO_PROJECT, channel: EXPO_CHANNEL };
    const answer = await askExpo(token, PHONES_QUERY, names);
    if (answer.state !== "known") return { state: answer.state };
    const phones = toPhoneApps(answer.data, EXPO_PROJECT);
    return phones
      ? { state: "known", project: EXPO_PROJECT, channel: EXPO_CHANNEL, ...phones }
      : { state: "no_answer" };
  }
}
