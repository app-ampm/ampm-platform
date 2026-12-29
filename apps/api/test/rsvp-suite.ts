import type {
  GuestLink,
  GuestLinkCreateInput,
  RsvpCodeSent,
  RsvpFindRequestInput,
  RsvpFound,
  RsvpOpenAnswer,
} from "@ampm/core";
import request from "supertest";
import { expect, vi } from "vitest";

import { RateLimitStore } from "../src/common/rate-limit/rate-limit.store.js";
import { startGuests, type GuestsSuite } from "./guests-suite.js";
import type { Login } from "./weddings-suite.js";

// A guest's code is in the answer here, which it never is in production.
process.env["CLIENT_OTP_SCREEN_ECHO"] = "true";

/** The development bot check takes any pass. */
export const DEV_BOT_CHECK = "dev-bot-check";
const RSVP_TEAM = "+919820011122";

type Sent = request.Test;

/** The guests suite with their own public pages, and an RSVP team they can ring. */
export interface RsvpSuite extends GuestsSuite {
  /** A new wedding whose guests can be sent links. */
  rsvpWedding(name: string, ...team: readonly Login[]): Promise<string>;
  /** Issues a link as the RSVP team, and answers it with its secret. */
  link(projectId: string, body: GuestLinkCreateInput): Promise<GuestLink & { secret: string }>;
  /** One request of a guest's page, or of another address given whole; `session` goes as the Bearer. */
  guest(method: "get" | "post", path: string, body?: object, session?: string): Sent;
  open(token: string): Promise<RsvpOpenAnswer>;
  start(token: string): Promise<RsvpFound>;
  /** Says who somebody is on a link that many hold. The code is in the answer here, where one was really sent. */
  find(token: string, who: Partial<RsvpFindRequestInput>): Promise<RsvpCodeSent>;
  /** Finds a household and types the code it was sent. */
  enterBy(token: string, who: Partial<RsvpFindRequestInput>): Promise<RsvpFound>;
  /** Begins the counting of tries again, as an hour later. */
  forgetTries(): void;
}

/** The secret in a link's address, which a browser keeps to itself. */
export const secretOf = ({ url }: Pick<GuestLink, "url">): string => {
  expect(url).toMatch(/\/rsvp#k=rvl_[A-Za-z0-9_-]{43}$/);
  return url?.split("#k=")[1] ?? "";
};

/**
 * Starts the guests suite (`startGuests`) with what the guests' pages need.
 *
 * @example
 * let rsvp: RsvpSuite;
 * beforeAll(async () => (rsvp = await startRsvp("E2E-Rsvp")));
 */
export async function startRsvp(tag: string): Promise<RsvpSuite> {
  const guests = await startGuests(tag);
  const { app } = guests.suite;
  const store = app.get(RateLimitStore);
  const hit = store.hit.bind(store);
  let round = 0;
  vi.spyOn(store, "hit").mockImplementation((key, windowMs) => hit(`${round}:${key}`, windowMs));

  const guest: RsvpSuite["guest"] = (method, path, body, session) => {
    const call = request(app.getHttpServer())[method](
      path.startsWith("/") ? path : `/rsvp/${path}`,
    );
    if (session) call.set("authorization", `Bearer ${session}`);
    return body === undefined ? call : call.send(body);
  };
  const answered = async <T>(call: Sent): Promise<T> => {
    const res = await call;
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data as T;
  };

  const find: RsvpSuite["find"] = (token, who) =>
    answered(
      guest("post", "find", {
        token,
        name: "Nobody Atall",
        phone: "+91 90000 00000",
        botToken: DEV_BOT_CHECK,
        ...who,
      }),
    );

  return {
    ...guests,
    guest,
    forgetTries: () => {
      round += 1;
    },
    rsvpWedding: async (name, ...team) => {
      const projectId = await guests.guestWedding(name, ...team);
      await guests.suite.prisma.weddingGuestSettings.create({
        data: { projectId, rsvpPhone: RSVP_TEAM, rsvpHours: "10:00 to 19:00" },
      });
      return projectId;
    },
    link: async (projectId, body) => {
      const res = await guests.on(guests.rsvp.subject, "post", projectId, "/guest-links", body);
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      const link = res.body.data as GuestLink;
      return { ...link, secret: secretOf(link) };
    },
    open: (token) => answered(guest("post", "open", { token })),
    start: (token) => answered(guest("post", "start", { token })),
    find,
    enterBy: async (token, who) => {
      const { ticket, screenCode } = await find(token, who);
      expect(screenCode, "no code was sent").toBeDefined();
      return answered(guest("post", "code", { token, ticket, code: screenCode }));
    },
  };
}
