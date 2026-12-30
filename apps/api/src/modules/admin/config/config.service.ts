import { Injectable } from "@nestjs/common";
import {
  CONFIG_REGISTRY,
  errors,
  isConfigKey,
  type ConfigKey,
  type ConfigListView,
  type ConfigView,
  type ConsultancyChargeablePolicy,
  type ConsultancyClientNotices,
  type ConsultancyMilestoneVisibilityPolicy,
  type FamilyBudgetPolicy,
  type FinalAccountPolicy,
  type LargeChangesPolicy,
  type FeatureFlags,
  type GuestRemindersPolicy,
  type GuestTiers,
  type HotelCuisineOptions,
  type HotelFormPolicy,
  type LeadQuestionnaireTemplate,
  type LegalVersions,
  type MarginTargetPolicy,
  type ApprovalsPolicy,
  type BankDetailsPolicy,
  type ChatConsolePolicy,
  type HotelFormUploadLimits,
  type DemoCatalogueLimits,
  type HotelVerificationPolicy,
  type NotificationChannelDefaults,
  type NotificationTemplates,
  type PaymentRemindersPolicy,
  type ReconciliationPolicy,
  type RetentionPolicy,
  type RoomReleasePolicy,
  type ClosingPolicy,
  type DayPhonePolicy,
  type IncidentPolicy,
  type RosterPolicy,
  type SessionIdleTimeouts,
  type StorageDiskGuard,
  type SubscriptionPolicy,
  type VendorAvailabilityPolicy,
  type VendorConfirmationPolicy,
} from "@ampm/core";

import type { Found, SharedCache } from "../../../common/shared-cache/shared-cache.js";
import { SharedCaches } from "../../../common/shared-cache/shared-caches.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import { ConfigRepository } from "./config.repository.js";

/**
 * The one typed accessor for configuration (api.md "configuration, not code"). A `configurations`
 * row overrides the registry's baseline; a row that does not match the key's schema is refused as a
 * server misconfiguration (500). Values are cached five minutes and dropped when a write invalidates
 * the key; `getFresh` reads past the cache. Add a key by adding a registry entry in `@ampm/core` and an
 * overload here.
 *
 * @example
 * const { staffMinutes } = await this.config.get("session.idle_timeouts");
 */
@Injectable()
export class ConfigService {
  private readonly cache: SharedCache<unknown>;

  constructor(
    private readonly repository: ConfigRepository,
    private readonly audit: AuditService,
    private readonly prisma: PrismaService,
    caches: SharedCaches,
  ) {
    this.cache = caches.open("configurations");
  }

  get(key: "session.idle_timeouts"): Promise<SessionIdleTimeouts>;
  get(key: "notification.default_channels"): Promise<NotificationChannelDefaults>;
  get(key: "notification.templates"): Promise<NotificationTemplates>;
  get(key: "feature.flags"): Promise<FeatureFlags>;
  get(key: "subscription.policy"): Promise<SubscriptionPolicy>;
  get(key: "hotel.verification_policy"): Promise<HotelVerificationPolicy>;
  get(key: "demo.catalogue"): Promise<DemoCatalogueLimits>;
  get(key: "hotel.cuisine_options"): Promise<HotelCuisineOptions>;
  get(key: "consultancy.chargeable_services"): Promise<ConsultancyChargeablePolicy>;
  get(key: "consultancy.milestone_amounts_visible"): Promise<ConsultancyMilestoneVisibilityPolicy>;
  get(key: "consultancy.client_notices"): Promise<ConsultancyClientNotices>;
  get(key: "storage.disk_guard"): Promise<StorageDiskGuard>;
  get(key: "hotel_form.policy"): Promise<HotelFormPolicy>;
  get(key: "hotel_form.upload_limits"): Promise<HotelFormUploadLimits>;
  get(key: "chat.console"): Promise<ChatConsolePolicy>;
  get(key: "legal.versions"): Promise<LegalVersions>;
  get(key: "crm.lead_questionnaire"): Promise<LeadQuestionnaireTemplate>;
  get(key: "finance.reconciliation"): Promise<ReconciliationPolicy>;
  get(key: "approvals.policy"): Promise<ApprovalsPolicy>;
  get(key: "finance.payment_reminders"): Promise<PaymentRemindersPolicy>;
  get(key: "finance.bank_details"): Promise<BankDetailsPolicy>;
  get(key: "budget.family_view"): Promise<FamilyBudgetPolicy>;
  get(key: "weddings.large_changes"): Promise<LargeChangesPolicy>;
  get(key: "vendors.availability"): Promise<VendorAvailabilityPolicy>;
  get(key: "vendors.confirmation"): Promise<VendorConfirmationPolicy>;
  get(key: "finance.margin_target"): Promise<MarginTargetPolicy>;
  get(key: "finance.final_account"): Promise<FinalAccountPolicy>;
  get(key: "guests.tiers"): Promise<GuestTiers>;
  get(key: "guests.reminders"): Promise<GuestRemindersPolicy>;
  get(key: "rooms.release"): Promise<RoomReleasePolicy>;
  get(key: "wedding_day.closing"): Promise<ClosingPolicy>;
  get(key: "wedding_day.roster"): Promise<RosterPolicy>;
  get(key: "wedding_day.incidents"): Promise<IncidentPolicy>;
  get(key: "wedding_day.phone"): Promise<DayPhonePolicy>;
  get(key: "retention.periods"): Promise<RetentionPolicy>;
  async get(key: ConfigKey): Promise<unknown> {
    return this.resolve(key);
  }

  /**
   * Reads a key past the five-minute cache, from its row or the registry baseline, schema-checked as `get`
   * does: for a switch that must take effect at once in every process, as the hotel form's mode must (the
   * API and the worker read `hotel_form.policy` fresh each time, D-188 §6). What it reads also refreshes
   * this process's cache. Add an overload for each key read so.
   *
   * @example
   * const { mode } = await this.config.getFresh("hotel_form.policy");
   */
  getFresh(key: "hotel_form.policy"): Promise<HotelFormPolicy>;
  getFresh(key: "feature.flags"): Promise<FeatureFlags>;
  async getFresh(key: ConfigKey): Promise<unknown> {
    return this.parse(key, await this.cache.fresh(key, () => this.load(key)));
  }

  /**
   * Reads one configuration value for the admin console (`GET /admin/configurations/:key`): an unknown
   * key is absence (404), a known key is loaded, schema-checked and returned as its `{ key, value }`
   * view. Not audited — configuration values are not restricted (a Super Admin or Finance reads any key;
   * `admin.configurations.read`). Writes stay Super-Admin only (`admin.configurations.update`).
   */
  async read(key: string): Promise<ConfigView> {
    if (!isConfigKey(key)) throw errors.notFound("Unknown configuration key");
    return { key, value: await this.resolve(key) };
  }

  /**
   * Reads every configuration key for the admin inventory (`GET /admin/configurations`): each registry
   * key is resolved, schema-checked and returned as its `{ key, value }` view. The registry is a fixed,
   * small set behind a five-minute cache, so the keys resolve together and the list is returned whole.
   * Not audited — the same read right as a single key (`admin.configurations.read`; Super Admin, Finance).
   */
  async list(): Promise<ConfigListView> {
    const keys = Object.keys(CONFIG_REGISTRY) as ConfigKey[];
    const entries = await Promise.all(
      keys.map(async (key) => ({ key, value: await this.resolve(key) })),
    );
    return { entries };
  }

  /** Loads a known key from the cache or its row, validates it against the key's schema, and returns it. */
  private async resolve(key: ConfigKey): Promise<unknown> {
    return this.parse(key, await this.cache.through(key, () => this.load(key)));
  }

  /** A stored value checked against its key's schema; a value that does not match is a 500. */
  private parse(key: ConfigKey, raw: unknown): unknown {
    const parsed = CONFIG_REGISTRY[key].schema.safeParse(raw);
    if (!parsed.success) {
      throw errors.internal(`Configuration "${key}" is malformed`);
    }
    return parsed.data;
  }

  /**
   * Writes a configuration value (the audit-on-mutation worked example, D-033/brief §5.5): the value
   * must match the key's registry schema, the row is upserted, the cache is dropped, and the change
   * is audited with its before/after images. A Super Admin only reaches this through the controller.
   */
  async set(key: string, value: unknown): Promise<ConfigView> {
    if (!isConfigKey(key)) throw errors.notFound("Unknown configuration key");
    // The write and its audit commit together; the cache is dropped only after the transaction commits.
    const result = await this.prisma.$transaction((tx) => this.setWithin(key, value, tx));
    this.cache.forget(key);
    return result;
  }

  /**
   * The same validated, audited write inside a caller's transaction, for a change that must commit with
   * its own rows (publishing a legal text sets `legal.versions`, D-242). The caller drops the cache with
   * `invalidate(key)` once its transaction has committed.
   */
  async setWithin(
    key: ConfigKey,
    value: unknown,
    tx: Prisma.TransactionClient,
  ): Promise<ConfigView> {
    const parsed = CONFIG_REGISTRY[key].schema.safeParse(value);
    if (!parsed.success) {
      throw errors.validation(
        parsed.error.issues.map((issue) => ({
          path: ["value", ...issue.path].map(String).join("."),
          message: issue.message,
        })),
      );
    }
    const before = await this.repository.findByKey(key, tx);
    const row = await this.repository.upsert(key, parsed.data, tx);
    await this.audit.record(
      {
        action: before ? "update" : "create",
        entityType: "configuration",
        entityId: row.id,
        // No prior value means no before image (a create); config values are not PII, so do not mask.
        before: before ? before.valueJson : undefined,
        after: parsed.data,
        maskImages: false,
      },
      tx,
    );
    return { key, value: parsed.data };
  }

  /** Drops a key from the cache of every process (D-457); the write path calls this after a change is committed. */
  invalidate(key: ConfigKey): void {
    this.cache.forget(key);
  }

  private async load(key: ConfigKey): Promise<Found<unknown>> {
    const row = await this.repository.findByKey(key);
    return { value: row ? row.valueJson : CONFIG_REGISTRY[key].default };
  }
}
