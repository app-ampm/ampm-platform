import { Inject, Injectable } from "@nestjs/common";
import {
  errors,
  isAppError,
  PROVIDER_KEY_VALUES,
  providerKeyFields,
  providerKeySet,
  type ProviderKeys,
  type ProviderKeySet,
  type RemoveProviderKeys,
  type SaveProviderKeys,
} from "@ampm/core";

import type { KeyValues } from "../../common/provider-keys/provider-key-settings.js";
import { ProviderKeysRepository } from "../../common/provider-keys/provider-keys.repository.js";
import { ProviderKeysStore } from "../../common/provider-keys/provider-keys.store.js";
import { PrismaService } from "../../db/prisma.service.js";
import { ENV, type Env } from "../../env.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { CodeAgain } from "../auth/code-again.service.js";
import { DeveloperNotices } from "./developer-notices.js";
import { ProviderKeyTry } from "./provider-key-try.js";
import { shownOf, toKeySetView } from "./provider-keys.view.js";
import { superAdminOnly } from "./super-admin-only.js";

const refuse = (path: string, message: string) =>
  errors.validation([{ path: `values.${path}`, message }], message);

const takesRealMoney = ({ RAZORPAY_KEY_ID }: Env) =>
  RAZORPAY_KEY_ID?.startsWith("rzp_live_") ?? false;

/**
 * The keys of the providers (D-436): a Super Admin pastes them, and they hold at once, in place of the server's own. Before
 * one is saved the authenticator code is asked for, the settings are held against the rules of env.ts, and the provider is
 * tried; nothing is saved when any of these says no. No answer and no audit entry holds a key.
 */
@Injectable()
export class ProviderKeysService {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly prisma: PrismaService,
    private readonly store: ProviderKeysStore,
    private readonly repo: ProviderKeysRepository,
    private readonly keyTry: ProviderKeyTry,
    private readonly codeAgain: CodeAgain,
    private readonly audit: AuditService,
    private readonly notices: DeveloperNotices,
  ) {}

  async list(principal: Principal): Promise<ProviderKeys> {
    superAdminOnly(principal);
    await this.store.refresh();
    return {
      sets: providerKeySet.options.map((set) => toKeySetView(set, this.store.held(set))),
      asksForCode: this.codeAgain.isAsked(),
    };
  }

  async save(body: SaveProviderKeys, principal: Principal): Promise<ProviderKeys> {
    const { userId, email } = superAdminOnly(principal);
    const step = await this.codeAgain.match(userId, body.code);
    await this.store.refresh();
    const values = this.wholeSet(body.set, body.values);
    this.holdToRules(body.set, values);
    const settings = this.allowed(() => this.store.settingsWith(body.set, values));
    const mobile = body.set === "sms" ? body.testMobile : null;
    await this.keyTry.run(body.set, settings, { email, mobile });
    await this.codeAgain.spend(userId, step);
    const keysId = await this.prisma.$transaction(async (tx) => {
      const sealed = { sealed: this.store.seal(values), shown: shownOf(body.set, values) };
      const row = await this.repo.save(body.set, { ...sealed, by: userId }, tx);
      const changed = Object.keys(body.values);
      await this.record("update", row.id, { keys: body.set, changed }, tx);
      return row.id;
    });
    await this.notices.keysChanged(keysId);
    return this.list(principal);
  }

  /** The server's own keys hold again, where it has some. */
  async remove({ set, code }: RemoveProviderKeys, principal: Principal): Promise<ProviderKeys> {
    const { userId } = superAdminOnly(principal);
    const step = await this.codeAgain.match(userId, code);
    await this.store.refresh();
    this.holdToRulesWithout(set);
    await this.codeAgain.spend(userId, step);
    const keysId = await this.prisma.$transaction(async (tx) => {
      const gone = await this.repo.remove(set, tx);
      if (!gone) throw errors.notFound();
      await this.record("delete", gone.id, { keys: set }, tx);
      return gone.id;
    });
    await this.notices.keysChanged(keysId);
    return this.list(principal);
  }

  /**
   * What was sent over what holds now: a part that was left out stays as it is. Another Razorpay key has a secret and a
   * webhook of its own, so with one nothing stays: its payments would be turned away, and nobody would be told.
   */
  private wholeSet(set: ProviderKeySet, sent: Readonly<Record<string, unknown>>): KeyValues {
    const nothing = Object.fromEntries(providerKeyFields(set).map((name) => [name, null]));
    const { values: held } = this.store.held(set);
    const isOtherKey = "keyId" in sent && sent["keyId"] !== held?.["keyId"];
    const merged: Record<string, unknown> = { ...nothing, ...(isOtherKey ? {} : held), ...sent };
    const whole = PROVIDER_KEY_VALUES[set].safeParse(merged);
    if (whole.success) return whole.data;
    throw errors.validation(
      whole.error.issues.map(({ path, message }) => ({
        path: ["values", ...path].map(String).join("."),
        message: (merged[String(path[0])] ?? null) === null ? "This is needed as well" : message,
      })),
    );
  }

  /** What may never be undone by a paste: real payments, and codes that no longer show on the screen. */
  private holdToRules(set: ProviderKeySet, values: KeyValues): void {
    const isTestKey = values["keyId"]?.startsWith("rzp_test_") ?? false;
    if (set === "payments" && isTestKey && takesRealMoney(this.env)) {
      throw refuse(
        "keyId",
        "Real payments are on. A test key would turn them off for every client",
      );
    }
    if (set === "sms" && values["showsCodes"] === "true" && !this.env.CLIENT_OTP_SCREEN_ECHO) {
      throw refuse("showsCodes", "Codes no longer show on the screen, and that stays so");
    }
  }

  /** The same for taking a set away, which brings the server's own back. */
  private holdToRulesWithout(set: ProviderKeySet): void {
    const next = this.allowed(() => this.store.settingsWithout(set));
    if (takesRealMoney(this.env) && !takesRealMoney(next)) {
      throw errors.conflict(
        "Real payments are on, and removing these keys would turn them off for every client. Paste new ones over them",
      );
    }
    if (next.CLIENT_OTP_SCREEN_ECHO && !this.env.CLIENT_OTP_SCREEN_ECHO) {
      throw errors.conflict(
        "Without these keys, clients’ sign-in codes would show on the screen again. Paste new ones over them",
      );
    }
  }

  /** The settings as they would be; what the server would refuse to start with is refused here. */
  private allowed(settings: () => Env): Env {
    try {
      return settings();
    } catch (error) {
      if (!isAppError(error)) throw error;
      const [first] = error.details ?? [];
      const message = first ? `The server can’t run that way: ${first.message}` : error.message;
      throw errors.validation([{ message }], message);
    }
  }

  private record(
    action: "update" | "delete",
    entityId: string,
    after: Readonly<Record<string, unknown>>,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const of = { entityType: "provider_keys", entityId } as const;
    return this.audit.record({ action, ...of, after, maskImages: false }, tx);
  }
}
