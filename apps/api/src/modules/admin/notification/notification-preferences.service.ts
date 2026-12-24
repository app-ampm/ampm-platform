import { Inject, Injectable } from "@nestjs/common";
import {
  errors,
  isLockedOn,
  notificationPreferences,
  topicsFor,
  WHATSAPP_CONSENT_NOTICE,
  type NotificationAudience,
  type NotificationPreferences,
  type NotificationTopic,
  type SetTopicPreference,
  type TopicChannelState,
  type TopicPreference,
  type WhatsappOptInRequest,
} from "@ampm/core";
import { decide, decideReach } from "@ampm/policy";

import { AuditService } from "../../../policy/audit.service.js";
import { type Principal, toPolicyPrincipal } from "../../../policy/principal.types.js";
import { ConfigService } from "../config/config.service.js";
import { NOTIFICATION_ADAPTERS, type NotificationAdapters } from "./notification.adapter.js";
import {
  NotificationPreferencesRepository,
  type OptInRow,
  type PreferenceRow,
} from "./notification-preferences.repository.js";

/** The staff key over one's own notices (permission-matrix §5.1 "Notifications log", own). */
const STAFF_KEY = "admin.notifications.read";
/** The §6 row of a client's or the demo's own preferences. */
const CLIENT_ROW = "notification_preferences";
const NO_PREFERENCES = "No notification preferences";

interface Owner {
  readonly userId: string;
  readonly audience: NotificationAudience;
}

/** On unless a stored choice for every one of the topic's event types says off. */
function isOn(
  topic: NotificationTopic,
  channel: string,
  choices: readonly PreferenceRow[],
): boolean {
  return topic.eventTypes.every(
    (eventType) =>
      choices.find((row) => row.eventType === eventType && row.channel === channel)?.enabled ??
      true,
  );
}

/** A topic as its person sees it: mandatory channels locked on, WhatsApp locked off until opted in. */
function topicState(
  topic: NotificationTopic,
  choices: readonly PreferenceRow[],
  optedIn: boolean,
): TopicPreference {
  const channels = topic.channels.map((channel): TopicChannelState => {
    if (isLockedOn(topic, channel)) return { channel, enabled: true, locked: true };
    if (channel === "whatsapp" && !optedIn) return { channel, enabled: false, locked: true };
    return { channel, enabled: isOn(topic, channel, choices), locked: false };
  });
  return { topic: topic.key, mandatory: topic.mandatory, channels };
}

function optInView(row: OptInRow) {
  return {
    optedIn: row.optedInAt !== null,
    consentVersion: row.consentVersion,
    optedInAt: row.optedInAt?.toISOString() ?? null,
    hasMobile: row.phone !== null && row.phone !== "",
  };
}

/**
 * A person's own notification preferences (W2 slice 2c, D-211): per topic and channel, from the shared
 * catalogue (`NOTIFICATION_TOPICS`), with the mandatory topics locked on, and a client's WhatsApp
 * opt-in recorded with the version of the notice they agreed to (U-10). Staff hold theirs through the
 * Notifications log row at own scope (permission-matrix §5 preamble); a client or demo prospect
 * through §6 "Notification preferences". Any refusal is the 404 of no preferences (security.md).
 */
@Injectable()
export class NotificationPreferencesService {
  constructor(
    private readonly preferences: NotificationPreferencesRepository,
    private readonly audit: AuditService,
    @Inject(NOTIFICATION_ADAPTERS) private readonly adapters: NotificationAdapters,
    private readonly config: ConfigService,
  ) {}

  async get(principal: Principal): Promise<NotificationPreferences> {
    return this.view(this.owner(principal, "read"));
  }

  async setTopic(
    principal: Principal,
    topicKey: string,
    body: SetTopicPreference,
  ): Promise<NotificationPreferences> {
    const owner = this.owner(principal, "update");
    const offered = await this.offered(owner.audience);
    const topic = offered.find((candidate) => candidate.key === topicKey);
    if (!topic) throw errors.notFound("No such notification topic");
    if (!topic.channels.includes(body.channel)) {
      throw errors.validation([{ path: "channel", message: "This topic is not sent that way" }]);
    }
    if (isLockedOn(topic, body.channel))
      throw errors.conflict("These notices cannot be turned off");
    if (body.channel === "whatsapp" && body.enabled && !(await this.isOptedIn(owner.userId))) {
      throw errors.conflict("Opt in to WhatsApp before turning it on");
    }
    await this.preferences.choose(owner.userId, topic.eventTypes, body.channel, body.enabled);
    return this.view(owner);
  }

  /** Opts a client in to WhatsApp under the current notice; agreeing again to it changes nothing. */
  async optIn(principal: Principal, body: WhatsappOptInRequest): Promise<NotificationPreferences> {
    const owner = this.clientOwner(principal);
    if (body.noticeVersion !== WHATSAPP_CONSENT_NOTICE.version) {
      throw errors.conflict("The WhatsApp notice has changed; read it again before opting in");
    }
    const row = await this.optInRow(owner.userId);
    if (!optInView(row).hasMobile) throw errors.conflict("Add a mobile number before opting in");
    if (row.optedInAt === null || row.consentVersion !== body.noticeVersion) {
      await this.changeOptIn(owner.userId, row, new Date(), body.noticeVersion);
    }
    return this.view(owner);
  }

  async optOut(principal: Principal): Promise<NotificationPreferences> {
    const owner = this.clientOwner(principal);
    const row = await this.optInRow(owner.userId);
    if (row.optedInAt !== null) await this.changeOptIn(owner.userId, row, null, null);
    return this.view(owner);
  }

  /**
   * The audience's topics: none of a part of AMPM that is switched off (D-306), and no push switch while
   * AMPM cannot send a push (D-245).
   */
  private async offered(audience: NotificationAudience): Promise<readonly NotificationTopic[]> {
    const flags = await this.config.get("feature.flags");
    const topics = topicsFor(
      audience,
      Object.keys(flags).filter((name) => flags[name] === true),
    );
    if (this.adapters.isLive("push")) return topics;
    return topics.map((topic) => ({
      ...topic,
      channels: topic.channels.filter((channel) => channel !== "push"),
    }));
  }

  private async view(owner: Owner): Promise<NotificationPreferences> {
    const topics = await this.offered(owner.audience);
    const choices = await this.preferences.choices(
      owner.userId,
      topics.flatMap((topic) => topic.eventTypes),
    );
    const optIn = owner.audience === "client" ? await this.optInRow(owner.userId) : null;
    const optedIn = optIn?.optedInAt != null;
    return notificationPreferences.parse({
      topics: topics.map((topic) => topicState(topic, choices, optedIn)),
      whatsapp: optIn ? optInView(optIn) : null,
    });
  }

  /** The opt-in and its audit event, in one transaction (consent is a record, security.md). */
  private async changeOptIn(
    userId: string,
    before: OptInRow,
    optedInAt: Date | null,
    consentVersion: string | null,
  ): Promise<void> {
    await this.preferences.setOptIn(userId, { optedInAt, consentVersion }, (tx) =>
      this.audit.record(
        {
          action: "update",
          entityType: "user",
          entityId: userId,
          before: {
            whatsappOptIn: before.optedInAt !== null,
            whatsappConsentVersion: before.consentVersion,
          },
          after: { whatsappOptIn: optedInAt !== null, whatsappConsentVersion: consentVersion },
          maskImages: false,
        },
        tx,
      ),
    );
  }

  private async isOptedIn(userId: string): Promise<boolean> {
    return (await this.preferences.optIn(userId))?.optedInAt != null;
  }

  private async optInRow(userId: string): Promise<OptInRow> {
    const row = await this.preferences.optIn(userId);
    if (!row) throw errors.notFound(NO_PREFERENCES);
    return row;
  }

  /** WhatsApp is offered to clients and demo prospects only (U-10); the team gets a 404. */
  private clientOwner(principal: Principal): Owner {
    const owner = this.owner(principal, "update");
    if (owner.audience !== "client") throw errors.notFound(NO_PREFERENCES);
    return owner;
  }

  /** The caller's user id and audience when they may hold their own preferences; otherwise a 404. */
  private owner(principal: Principal, action: "read" | "update"): Owner {
    if (principal.type === "system") throw errors.notFound(NO_PREFERENCES);
    if (principal.type === "staff") {
      const { allowed } = decide(toPolicyPrincipal(principal), STAFF_KEY, {
        ownerId: principal.userId,
      });
      if (!allowed) throw errors.notFound(NO_PREFERENCES);
      return { userId: principal.userId, audience: "staff" };
    }
    if (!decideReach(principal.type, CLIENT_ROW, action).allowed) {
      throw errors.notFound(NO_PREFERENCES);
    }
    return { userId: principal.userId, audience: "client" };
  }
}
