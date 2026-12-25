import { z } from "zod";

import { staffCall } from "./local-api";

/*
 * The guest list as the site's end-to-end tests drive it (D-364): the two switches it needs, and a made-up household on
 * the seeded wedding with the links its guests open. Never point these at a shared or production API.
 */

const FLAGS = "/admin/configurations/feature.flags";
const flagsAnswer = z.object({ data: z.object({ value: z.record(z.string(), z.boolean()) }) });
type Flags = z.infer<typeof flagsAnswer>["data"]["value"];

/** The switches as they stand. */
export async function readFlags(token: string): Promise<Flags> {
  return (await staffCall(FLAGS, flagsAnswer, { token })).data.value;
}

/** Sets the switches, as a Super Admin would. */
export async function writeFlags(token: string, value: Flags): Promise<void> {
  await staffCall(FLAGS, flagsAnswer, { method: "PUT", body: { value }, token });
}

const WEDDINGS = "/projects-admin/weddings";
const weddings = z.object({
  data: z.object({
    items: z.array(z.object({ id: z.string(), name: z.string(), status: z.string() })),
  }),
});
const options = z.object({
  data: z.object({ functions: z.array(z.object({ id: z.string(), name: z.string() })) }),
});
const made = z.object({ data: z.object({ id: z.string() }) });
const link = z.object({ data: z.object({ id: z.string(), url: z.string() }) });
const links = z.object({
  data: z.object({
    items: z.array(z.object({ id: z.string(), scope: z.string(), url: z.string().nullable() })),
  }),
});

/** A link as AMPM sends it. */
export interface GuestLink {
  readonly id: string;
  /** `<site>/rsvp#k=<secret>` */
  readonly url: string;
  readonly secret: string;
}

/** Two made-up guests on the seeded wedding, and how to reach their invitation. */
export interface GuestHousehold {
  readonly wedding: { readonly id: string; readonly name: string };
  readonly id: string;
  readonly functions: readonly string[];
  /** Rohan's number, as he types it. */
  readonly phone: string;
  /** The household's own link. */
  readonly own: GuestLink;
  /** The link the bride's side shares. */
  readonly shared: GuestLink;
}

const linkOf = ({ id, url }: { readonly id: string; readonly url: string }): GuestLink => ({
  id,
  url,
  secret: url.slice(url.indexOf("#k=") + 3),
});

let phoneSeq = Math.floor(Math.random() * 9000);

/** A reserved test mobile (70000 2XXXX) no other household of this run has. */
function freshPhone(): string {
  phoneSeq = (phoneSeq + 1) % 10_000;
  return `70000 2${String(phoneSeq).padStart(4, "0")}`;
}

/** The bride's side link: there is one at a time, so a run finds the one that is there. */
async function sharedLink(wedding: string): Promise<GuestLink> {
  const path = `${WEDDINGS}/${wedding}/guest-links`;
  // Without the households' own: a database that has seen many runs has pages of those.
  const { items } = (await staffCall(`${path}?kind=shared`, links)).data;
  const open = items.find(({ scope, url }) => scope === "side" && url !== null);
  if (open?.url) return linkOf({ id: open.id, url: open.url });
  const body = { scope: "side", side: "bride" };
  return linkOf((await staffCall(path, link, { method: "POST", body })).data);
}

/**
 * Adds the Kapoors to the seeded wedding, Rohan and Meera, asked to every function and free to bring one more, and
 * issues their link.
 */
export async function createHousehold(): Promise<GuestHousehold> {
  const { items } = (await staffCall(`${WEDDINGS}?limit=50`, weddings)).data;
  const wedding = items.find(({ status }) => status === "planning");
  if (wedding === undefined) throw new Error("The seeded database has no wedding in planning");
  const base = `${WEDDINGS}/${wedding.id}`;
  const { functions } = (await staffCall(`${base}/households/options`, options)).data;
  const functionIds = functions.map(({ id }) => id);
  const phone = freshPhone();
  const guests = [
    { firstName: "Rohan", lastName: "Kapoor", phone, functionIds },
    { firstName: "Meera", lastName: "Kapoor", functionIds },
  ];
  const household = {
    name: "The Kapoor household",
    side: "bride",
    maxAdditionalGuests: 1,
    guests,
  };
  const { id } = (await staffCall(`${base}/households`, made, { method: "POST", body: household }))
    .data;
  const body = { scope: "household", householdId: id };
  const own = linkOf((await staffCall(`${base}/guest-links`, link, { method: "POST", body })).data);
  const names = functions.map(({ name }) => name);
  return { wedding, id, functions: names, phone, own, shared: await sharedLink(wedding.id) };
}

/** Stops a link, as the RSVP team does. */
export async function stopLink({ wedding, own }: GuestHousehold): Promise<void> {
  const path = `${WEDDINGS}/${wedding.id}/guest-links/${own.id}/stop`;
  await staffCall(path, made, { method: "POST", body: {} });
}

/** Takes the household off the wedding again. */
export async function removeHousehold({ wedding, id }: GuestHousehold): Promise<void> {
  const removed = z.object({ data: z.object({ removed: z.literal(true) }) });
  await staffCall(`${WEDDINGS}/${wedding.id}/households/${id}`, removed, { method: "DELETE" });
}
