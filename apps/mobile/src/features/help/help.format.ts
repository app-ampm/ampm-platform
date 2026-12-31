import { staffRoleNames } from "@ampm/api-client";
import { listInWords, type MeResponse } from "@ampm/core";
import type { IconName } from "@ampm/ui";

import type { PlacePage } from "@/navigation/staff-place-list";
import { otherStaffAreas, staffAreasFor } from "@/navigation/staff-areas";
import { otherStaffPlaces, staffPlacesFor } from "@/navigation/staff-places";
import { hasTeamLook } from "@/navigation/team-look";

import { FIRST_TASKS, type FirstTask } from "./first-tasks";
import { PAGE_LINES } from "./page-lines";

/** A place of the person's menu, as Help goes through it. */
export interface HelpPlace {
  readonly key: string;
  readonly label: string;
  readonly icon: IconName;
  /** Its pages, one at least. */
  readonly pages: readonly Pick<PlacePage, "label" | "href">[];
}

/**
 * The person's own pages by the places of their menu, in its order and by its names, whichever menu they have.
 *
 *   helpPlacesFor(me).map(({ label }) => label); // ["Home", "Inbox", "Clients", "Settings"]
 */
export function helpPlacesFor(me: MeResponse): readonly HelpPlace[] {
  if (hasTeamLook(me)) return staffPlacesFor(me);
  return staffAreasFor(me).map(({ key, label, icon, href, pages = [] }) => ({
    ...{ key, label, icon },
    pages: pages.length > 0 ? pages : [{ label, href }],
  }));
}

/** What a page is for; nothing for one that says so by its name. */
export const lineOf = (href: string): string | undefined => PAGE_LINES.get(href);

/** Everyone has these two, whatever their work. */
const NOBODYS_WORK: ReadonlySet<string> = new Set(["home", "settings"]);
const workOf = (me: MeResponse): readonly HelpPlace[] =>
  helpPlacesFor(me).filter(({ key }) => !NOBODYS_WORK.has(key));

/** The first page of their work, for whoever has none of their role's own to start on. */
function startOf([place]: readonly HelpPlace[]): readonly FirstTask[] {
  const page = place?.pages[0];
  if (!place || !page) return [];
  const { label } = place;
  const line = `${lineOf(page.href) ?? label}.`;
  return [{ title: `Start with ${label}`, line, href: page.href, button: `Open ${label}` }];
}

/**
 * What the person starts with: one thing for each of their roles, on a page they can open and none twice. Nothing for
 * someone who has no work here yet.
 *
 *   const [first] = firstTasksFor(me); // first?.title === "Call the people who asked about AMPM"
 */
export function firstTasksFor(me: MeResponse): readonly FirstTask[] {
  const work = workOf(me);
  const theirs = new Set(helpPlacesFor(me).flatMap(({ pages }) => pages.map(({ href }) => href)));
  const tasks = new Map(
    me.roles
      .map((role) => FIRST_TASKS[role])
      .filter(({ href }) => theirs.has(href))
      .map((task) => [task.href, task]),
  );
  return tasks.size > 0 ? [...tasks.values()] : startOf(work);
}

/** What the welcome of a new colleague says. */
export interface Welcome {
  /** "Your role is Finance / Accounts." */
  readonly role: string;
  readonly places: readonly HelpPlace[];
  readonly first: FirstTask;
}

function roleLine(me: MeResponse): string {
  const names = staffRoleNames(me).map(({ name }) => name);
  return `${names.length === 1 ? "Your role is" : "Your roles are"} ${listInWords(names)}.`;
}

/**
 * The welcome of a colleague who has not put it away yet: their role, where their work is, and one thing to start with.
 * Null for everyone else, and for someone who has no role yet, who finds it once they do.
 *
 *   const welcome = welcomeFor(me);
 *   return welcome ? <WelcomeCard welcome={welcome} /> : null;
 */
export function welcomeFor(me: MeResponse | undefined): Welcome | null {
  if (!me?.needsWelcome) return null;
  const places = workOf(me);
  const [first] = firstTasksFor(me);
  return first && places.length > 0 ? { role: roleLine(me), places, first } : null;
}

/** "Hotels, Finance and reports aren’t part of your role.", so a missing place is an answer, not a bug. */
export function missingAreas(me: MeResponse): string | null {
  const others = hasTeamLook(me) ? otherStaffPlaces(me) : otherStaffAreas(me);
  const labels = others.map(({ label }) => label);
  if (labels.length === 0) return null;
  return `${listInWords(labels)} ${labels.length === 1 ? "isn’t" : "aren’t"} part of your role.`;
}
