import {
  GUEST_MESSAGE_PREFIX,
  indiaDay,
  type GuestBatch,
  type GuestBatchCheck,
  type GuestBatchInput,
  type GuestMessage,
  type Household,
  type InvitationChannel,
  type InvitationType,
} from "@ampm/core";
import { randomUUID } from "node:crypto";
import { expect, vi } from "vitest";

import { AppLogger } from "../src/common/logger.service.js";
import {
  NOTIFICATION_ADAPTERS,
  type NotificationAdapters,
  type NotificationDelivery,
} from "../src/modules/admin/notification/notification.adapter.js";
import {
  TemplateWhatsappAdapter,
  type WhatsappTemplateMessage,
} from "../src/modules/admin/notification/whatsapp.adapter.js";
import { whatsappRef } from "../src/modules/admin/notification/whatsapp-events.js";
import { GuestMessageClock } from "../src/modules/guests/messages/guest-message-clock.js";
import { GuestMessageRuns } from "../src/modules/guests/messages/guest-message-runs.service.js";
import { startRsvp, type RsvpSuite } from "./rsvp-suite.js";
import type { Login } from "./weddings-suite.js";

type Method = Parameters<RsvpSuite["on"]>[1];

/** What an invitation of a suite is made of, all of it agreed to unless told otherwise. */
export interface AgreedInvitation {
  readonly title?: string;
  readonly type?: InvitationType;
  readonly channels?: InvitationChannel[];
  /** One text for everyone, or the bride's side's and the groom's. */
  readonly words?: string | { readonly bride: string; readonly groom: string };
  readonly isAgreed?: boolean;
}

/** A wedding with three homes on its list, each reached in a way of its own. */
export interface ThreeHomes {
  readonly projectId: string;
  /** By email. */
  readonly sharma: Household;
  /** On the groom's side, by a number alone. */
  readonly rao: Household;
  /** Of neither side, and not at all. */
  readonly sen: Household;
}

export interface MessagesSuite extends RsvpSuite {
  /** The messages to guests that left by email, the newest last. */
  readonly emails: NotificationDelivery[];
  /** What a stand-in WhatsApp provider was given, once `whatsapp` has one. */
  readonly whatsapps: WhatsappTemplateMessage[];
  /** The id it gave each of them, by which it reports on them later. */
  readonly whatsappIds: string[];
  readonly runs: GuestMessageRuns;
  /** Sets the time by which guests are written to: an hour of today in India, or a moment. */
  setTime(time: string | Date): void;
  /** AMPM has a WhatsApp provider: `answer` is what it does with each message; null takes it away. */
  whatsapp(answer: ((message: WhatsappTemplateMessage) => void) | null): void;
  /** A wedding with one home that has an email, one that has a number, and one that has neither. */
  threeHomes(name: string, ...team: readonly Login[]): Promise<ThreeHomes>;
  /** An invitation the family said yes to. Answers its id. */
  invitation(projectId: string, extra?: AgreedInvitation): Promise<string>;
  /** One request on a wedding's batches, as the RSVP team unless told otherwise. */
  batches(
    projectId: string,
    method: Method,
    path?: string,
    body?: object,
    subject?: string,
  ): ReturnType<RsvpSuite["on"]>;
  /** The words of a message to send by hand, or with a body what came of it, as the RSVP team unless told otherwise. */
  byHand(
    projectId: string,
    id: string,
    body?: object,
    subject?: string,
  ): ReturnType<RsvpSuite["on"]>;
  check(projectId: string, body: GuestBatchInput): Promise<GuestBatchCheck>;
  send(projectId: string, body: GuestBatchInput): Promise<GuestBatch>;
  batch(projectId: string, id: string): Promise<GuestBatch>;
  /** The messages of a wedding by the household's name. */
  messages(projectId: string, query?: string): Promise<Map<string, GuestMessage>>;
}

/** An hour of today in India, as a moment. */
export const todayAt = (hour: string): Date => new Date(`${indiaDay(new Date())}T${hour}:00+05:30`);

/**
 * Starts the RSVP suite with messages to guests, at noon in India whatever the clock of the machine says.
 *
 * @example
 * let guests: MessagesSuite;
 * beforeAll(async () => (guests = await startMessages("E2E-Messages")));
 */
export async function startMessages(tag: string): Promise<MessagesSuite> {
  const rsvp = await startRsvp(tag);
  const { app, prisma } = rsvp.suite;
  const team = rsvp.rsvp.subject;
  const now = vi.spyOn(app.get(GuestMessageClock), "now").mockReturnValue(todayAt("12:00"));

  const emails: NotificationDelivery[] = [];
  const whatsapps: WhatsappTemplateMessage[] = [];
  const whatsappIds: string[] = [];
  let answer: ((message: WhatsappTemplateMessage) => void) | null = null;
  const adapters = app.get<NotificationAdapters>(NOTIFICATION_ADAPTERS);
  const stub = adapters.for("email");
  const provider = new TemplateWhatsappAdapter(
    {
      sendTemplate: async (message) => {
        answer?.(message);
        whatsapps.push(message);
        const id = `wamid.${randomUUID()}`;
        whatsappIds.push(id);
        return { providerRef: whatsappRef(id) };
      },
    },
    app.get(AppLogger),
  );
  const isLive = (way: string) => way === "whatsapp" && answer !== null;
  vi.spyOn(adapters, "isLive").mockImplementation(isLive);
  vi.spyOn(adapters, "isLiveNow").mockImplementation(async (way) => isLive(way));
  vi.spyOn(adapters, "for").mockImplementation((way) =>
    way === "whatsapp"
      ? provider
      : {
          send: async (delivery) => {
            if (way === "email" && delivery.templateKey.startsWith(GUEST_MESSAGE_PREFIX)) {
              emails.push(delivery);
            }
            const { providerRef } = await stub.send(delivery);
            return { providerRef: `${providerRef}:${delivery.notice?.id}` };
          },
        },
  );

  const batches: MessagesSuite["batches"] = (projectId, method, path = "", body, subject = team) =>
    rsvp.on(subject, method, projectId, `/guest-batches${path}`, body);
  const answered = async <T>(call: ReturnType<RsvpSuite["on"]>, status: number): Promise<T> => {
    const res = await call;
    expect(res.status, JSON.stringify(res.body)).toBe(status);
    return res.body.data as T;
  };

  return {
    ...rsvp,
    emails,
    whatsapps,
    whatsappIds,
    runs: app.get(GuestMessageRuns),
    setTime: (time) => {
      now.mockReturnValue(typeof time === "string" ? todayAt(time) : time);
    },
    whatsapp: (given) => {
      answer = given;
    },
    threeHomes: async (name, ...others) => {
      const projectId = await rsvp.rsvpWedding(name, ...others);
      const meera = { firstName: "Meera", lastName: "Sharma", email: "meera@example.com" };
      const raj = { firstName: "Raj", lastName: "Rao", phone: "+91 98765 00201" };
      return {
        projectId,
        sharma: await rsvp.household(projectId, { name: "Sharma family", guests: [meera] }),
        rao: await rsvp.household(projectId, { name: "Rao family", side: "groom", guests: [raj] }),
        sen: await rsvp.household(projectId, { name: "Sen family", side: "other" }),
      };
    },
    invitation: async (projectId, extra = {}) => {
      const {
        title = "The invitation",
        type = "invitation",
        channels = ["email", "whatsapp"],
      } = extra;
      const { words = "Join us in Udaipur.", isAgreed = true } = extra;
      const text =
        typeof words === "string"
          ? { messageText: words }
          : { messageTextBride: words.bride, messageTextGroom: words.groom };
      const { userId } = rsvp.rsvp;
      const at = new Date();
      const { id } = await prisma.invitation.create({
        data: {
          projectId,
          title,
          invitationType: type,
          channels,
          status: isAgreed ? "approved" : "draft",
          clientVisible: isAgreed,
          versions: { create: { versionNumber: 1, status: "draft", ...text } },
        },
        select: { id: true },
      });
      if (!isAgreed) return id;
      const { id: recordId } = await prisma.invitationVersion.findFirstOrThrow({
        where: { invitationId: id },
        select: { id: true },
      });
      const approval = await prisma.approval.create({
        data: {
          projectId,
          recordType: "invitation_version",
          recordId,
          versionNumber: 1,
          requestedByUserId: userId,
          requestedAt: at,
          answerBy: at,
          status: "approved",
          decidedAt: at,
        },
        select: { id: true },
      });
      await prisma.invitationVersion.update({
        where: { id: recordId },
        data: {
          status: "approved",
          sharedAt: at,
          sharedBy: userId,
          approvalId: approval.id,
          decidedAt: at,
          decidedBy: userId,
        },
      });
      return id;
    },
    batches,
    byHand: (projectId, id, body, subject = team) =>
      rsvp.on(subject, body ? "post" : "get", projectId, `/guest-messages/${id}/by-hand`, body),
    check: (projectId, body) => answered(batches(projectId, "post", "/check", body), 200),
    send: (projectId, body) => answered(batches(projectId, "post", "", body), 201),
    batch: (projectId, id) => answered(batches(projectId, "get", `/${id}`), 200),
    messages: async (projectId, query = "") => {
      const path = `/guest-messages?limit=100${query}`;
      const page = await answered<{ items: GuestMessage[] }>(
        rsvp.on(team, "get", projectId, path),
        200,
      );
      return new Map(page.items.map((message) => [message.household.name, message]));
    },
  };
}
