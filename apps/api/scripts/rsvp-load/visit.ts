import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

import {
  addDays,
  RSVP_NOTICE_VERSION,
  rsvpCodeSent,
  rsvpFound,
  rsvpHousehold,
  type RsvpHousehold,
  type RsvpReplyRequestInput,
} from "@ampm/core";
import { z } from "zod";

import { ask, type Answer, type Question } from "../load/answers.js";
import type { LoadHousehold } from "./guest-list.js";

/** How one household went about it. */
export interface Visit {
  readonly answers: readonly Answer[];
  /** What it sent, once that was taken. */
  readonly sent: RsvpReplyRequestInput | null;
}

/** How long a household looks at its page before it sends: 3 to 9 seconds, far quicker than people are. */
const LOOKS_MS = { least: 3000, most: 9000 };
/** One in so many stays away from one function, presses "Send" twice, or sends from a second tab. */
const AWAY_EVERY = 7;
const TWICE_EVERY = 20;
const TWO_TABS_EVERY = 50;

const dataOf = <T>(schema: z.ZodType<T>, { body }: Answer): T =>
  z.object({ data: schema }).parse(body).data;

/** What the page sends: who comes to what, what they eat, how they travel, and that they need a room. */
function replyOf({ guests, wedding }: RsvpHousehold, number: number): RsvpReplyRequestInput {
  const flight = {
    mode: "flight",
    number: `AI ${100 + (number % 40)}`,
    needsPickup: true,
  } as const;
  return {
    sendId: randomUUID(),
    noticeVersion: RSVP_NOTICE_VERSION,
    guests: guests.map(({ id, answers }, place) => ({
      id,
      answers: answers.map(({ functionId }, at) => ({
        functionId,
        isComing: (number + place + at) % AWAY_EVERY !== 0,
      })),
      dietaryPreference: place % 2 === 0 ? "veg" : "jain",
      allergiesText: number % 9 === 0 ? "Peanuts" : null,
    })),
    travel: {
      arrival: { ...flight, date: addDays(wedding.dateFrom, -1), time: "13:05" },
      departure: { ...flight, date: addDays(wedding.dateTo, 1), time: "18:40" },
      stay: { needsRoom: "yes", wishes: null },
    },
  };
}

/** The reply, and by some of them once more in the same moment: by a second press, or from a second tab. */
function sendingsOf(reply: RsvpReplyRequestInput, number: number): RsvpReplyRequestInput[] {
  if (number % TWO_TABS_EVERY === 1) return [reply, { ...reply, sendId: randomUUID() }];
  return number % TWICE_EVERY === 2 ? [reply, reply] : [reply];
}

type Asks = (question: Question) => Promise<Answer | null>;

/** A household on a link many hold: who it is, then the code it was sent, which the API hands over off production. */
async function foundByCode(asks: Asks, token: string, who: object): Promise<Answer | null> {
  const body = { token, ...who, botToken: "dev-bot-check" };
  const sent = await asks({ path: "/rsvp/find", body });
  if (!sent) return null;
  const { ticket, screenCode: code } = dataOf(rsvpCodeSent, sent);
  return code === undefined ? null : asks({ path: "/rsvp/code", body: { token, ticket, code } });
}

/** One household from its link to its thanks, as its page asks: AC-34.2's guest. */
export async function visit(
  { secret: token, finds }: LoadHousehold,
  number: number,
): Promise<Visit> {
  // The addresses set aside for measuring networks, one for each household.
  const address = `198.18.${Math.floor(number / 250)}.${(number % 250) + 1}`;
  const answers: Answer[] = [];
  let session = "";
  const asks: Asks = async (question) => {
    const answer = await ask(question, { token: session, address });
    answers.push(answer);
    return answer.status < 300 ? answer : null;
  };
  const unsent = { answers, sent: null };
  if (!(await asks({ path: "/rsvp/open", body: { token } }))) return unsent;
  const found = finds
    ? await foundByCode(asks, token, finds)
    : await asks({ path: "/rsvp/start", body: { token } });
  if (!found) return unsent;
  session = dataOf(rsvpFound, found).sessionToken;
  if (!(await asks({ path: "/rsvp/confirm", body: {} }))) return unsent;
  const page = await asks({ path: "/rsvp/household" });
  if (!page) return unsent;
  await sleep(LOOKS_MS.least + Math.random() * (LOOKS_MS.most - LOOKS_MS.least));
  const reply = replyOf(dataOf(rsvpHousehold, page), number);
  const sendings = sendingsOf(reply, number);
  const said = await Promise.all(sendings.map((body) => asks({ path: "/rsvp/reply", body })));
  return { answers, sent: said.some(Boolean) ? reply : null };
}
