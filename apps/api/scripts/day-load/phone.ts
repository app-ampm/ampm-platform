import { setTimeout as sleep } from "node:timers/promises";

import {
  phoneChangesAnswer,
  PHONE_CHANGES_AT_ONCE,
  type NewPhoneChange,
  type PhoneChangeOutcome,
} from "@ampm/core";
import { z } from "zod";

import { ask, type Answer, type Caller } from "../load/answers.js";
import type { DayRole, OnDuty } from "./evening.js";
import type { Dark, Press } from "./presses.js";

/*
 * One phone of the crew: it reads its pages again and again, sends what is pressed as it is pressed, and keeps it in
 * order while it has no signal. The first list after that is sent twice, as when the line breaks before the answer.
 */

/** How often a phone reads the wedding again; the app does so every half minute. */
const LOOKS_MS = 5000;

const PAGES = ["", "/functions", "/readiness", "/run-of-show", "/incidents", "/roster"] as const;
const GUEST_PAGES = ["/check-ins", "/check-in-list", "/travel"] as const;
const WITH_GUESTS: readonly DayRole[] = ["project_manager", "hospitality", "rsvp_team"];

/** What somebody of this role reads of a wedding on its day. */
export const pagesOf = (role: DayRole, weddingId: string): string[] =>
  [...PAGES, ...(WITH_GUESTS.includes(role) ? GUEST_PAGES : [])].map(
    (page) => `/projects-admin/weddings/${weddingId}${page}`,
  );

type KeptChange = NewPhoneChange & { readonly id: string; readonly happenedAt: string };

export interface Evening {
  /** When it began, and how long it lasts, in milliseconds. */
  readonly startedAt: number;
  readonly lasts: number;
}

export interface PhoneUser {
  readonly person: OnDuty;
  readonly caller: Caller;
  readonly presses: readonly Press[];
  /** Null for a phone that keeps its signal. */
  readonly dark: Dark | null;
}

export interface PhoneNight {
  readonly answers: readonly Answer[];
  /** Everything pressed, as the phone kept it. */
  readonly pressed: readonly KeptChange[];
  /** What became of each, by its id. */
  readonly outcomes: ReadonlyMap<string, PhoneChangeOutcome>;
  /** A list that was sent again and answered differently, which it never may be. */
  readonly answeredDifferently: number;
}

const partOver = ({ startedAt, lasts }: Evening): number => (Date.now() - startedAt) / lasts;
const until = async ({ startedAt, lasts }: Evening, part: number): Promise<void> => {
  await sleep(Math.max(0, startedAt + part * lasts - Date.now()));
};
const isDark = (dark: Dark | null, part: number): boolean =>
  dark !== null && part >= dark.from && part < dark.to;

const taken = z.object({ data: phoneChangesAnswer });

/** Sends what waits, as many at once as the app does, until nothing waits. */
class Outbox {
  readonly answers: Answer[] = [];
  readonly outcomes = new Map<string, PhoneChangeOutcome>();
  answeredDifferently = 0;
  private waiting: KeptChange[] = [];

  constructor(private readonly user: PhoneUser) {}

  keep(change: KeptChange): void {
    this.waiting.push(change);
  }

  async send(isAgain = false): Promise<void> {
    while (this.waiting.length > 0) {
      const list = this.waiting.slice(0, PHONE_CHANGES_AT_ONCE);
      const said = await this.post(list);
      if (isAgain && (await this.post(list)) !== said) this.answeredDifferently += 1;
      this.waiting = this.waiting.filter(({ id }) => !this.outcomes.has(id));
    }
  }

  /** What was said of each, as one line. */
  private async post(changes: readonly KeptChange[]): Promise<string> {
    const body = { sentAt: new Date().toISOString(), madeBy: this.user.person.id, changes };
    const answer = await ask({ path: "/day-phone/changes", body }, this.user.caller);
    this.answers.push({
      ...answer,
      route: `${answer.route} (${changes.length > 1 ? "a list" : "one"})`,
    });
    if (answer.status !== 200) throw new Error(`a list was answered ${answer.status}`);
    const { answers } = taken.parse(answer.body).data;
    for (const { id, outcome } of answers) if (outcome !== "later") this.outcomes.set(id, outcome);
    return answers.map(({ id, outcome }) => `${id} ${outcome}`).join();
  }
}

/** Reads every page of theirs, again and again, but while there is no signal. */
async function look({ person, caller, dark }: PhoneUser, evening: Evening, weddingId: string) {
  const answers: Answer[] = [];
  await sleep(Math.random() * LOOKS_MS);
  while (partOver(evening) < 1) {
    if (!isDark(dark, partOver(evening))) {
      const pages = pagesOf(person.role, weddingId).map((path) => ask({ path }, caller));
      answers.push(...(await Promise.all(pages)));
    }
    await sleep(LOOKS_MS * (0.5 + Math.random()));
  }
  return answers;
}

/** Presses what there is to press, each at its time, and sends it at once or when the signal is back. */
async function press(user: PhoneUser, evening: Evening) {
  const box = new Outbox(user);
  const pressed: KeptChange[] = [];
  const { dark } = user;
  let hasWaited = false;
  for (const { at, id, change } of user.presses) {
    if (dark && hasWaited && at >= dark.to) {
      await until(evening, dark.to);
      await box.send(true);
      hasWaited = false;
    }
    await until(evening, at);
    const kept: KeptChange = { ...change, id, happenedAt: new Date().toISOString() };
    pressed.push(kept);
    box.keep(kept);
    if (isDark(dark, partOver(evening))) hasWaited = true;
    else await box.send();
  }
  if (dark) await until(evening, dark.to);
  await box.send(hasWaited);
  return { box, pressed };
}

/** One phone's evening. */
export async function usePhone(
  user: PhoneUser,
  evening: Evening,
  weddingId: string,
): Promise<PhoneNight> {
  const [read, { box, pressed }] = await Promise.all([
    look(user, evening, weddingId),
    press(user, evening),
  ]);
  const { outcomes, answeredDifferently } = box;
  return { answers: [...read, ...box.answers], pressed, outcomes, answeredDifferently };
}
