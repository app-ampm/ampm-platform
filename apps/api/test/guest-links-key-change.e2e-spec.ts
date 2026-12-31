import { randomBytes } from "node:crypto";

import type { GuestHandMessage, GuestLink } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { KeyRing } from "../src/identity/key-ring.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../src/identity/sign-in-keys.js";
import { startMessages, type MessagesSuite } from "./guest-messages-suite.js";
import { secretOf } from "./rsvp-suite.js";

/** Guests' links after AMPM's key was changed (D-480): theirs go on opening, and nobody is sent one that doesn't. */
describe("Guests' links over a change of the key (e2e)", () => {
  let guests: MessagesSuite;
  let keys: SignInKeys;
  let first: KeyRing;
  const next = { number: 2, key: randomBytes(32) };

  beforeAll(async () => {
    guests = await startMessages("E2E-KeyChange");
    keys = guests.suite.app.get<SignInKeys>(SIGN_IN_KEYS);
    first = keys.guestLinks;
  });
  beforeEach(() => {
    guests.setTime("12:00");
    use(first);
  });
  afterAll(() => guests.suite.close());

  /** What a restart with other settings does to the links alone. */
  const use = (guestLinks: KeyRing) => Object.assign(keys, { guestLinks });
  const linksOf = async (projectId: string, householdId: string): Promise<GuestLink[]> => {
    const path = `/guest-links?householdId=${householdId}`;
    const res = await guests.on(guests.rsvp.subject, "get", projectId, path);
    expect(res.status).toBe(200);
    return res.body.data.items;
  };
  /** A message to the home that somebody of the team sends by hand, and the address in it. */
  async function sendByHand(projectId: string, home: string, title: string) {
    const invitationId = await guests.invitation(projectId, { title });
    await guests.send(projectId, { invitationId, channel: "whatsapp" });
    const list = await guests.on(guests.rsvp.subject, "get", projectId, "/guest-messages?limit=50");
    const items = list.body.data.items as {
      id: string;
      household: { name: string };
      invitation: { title: string };
    }[];
    const id = items.find(
      (one) => one.household.name === home && one.invitation.title === title,
    )?.id;
    const read = async () => {
      const res = await guests.byHand(projectId, id ?? "");
      const { text = "" } = (res.body.data ?? {}) as Partial<GuestHandMessage>;
      return { status: res.status, url: /https?:\S+/.exec(text)?.[0] ?? null };
    };
    return { read };
  }
  const opens = async (url: string | null) =>
    Boolean((await guests.start(secretOf({ url }))).sessionToken);

  it("shows and sends the same address, and makes a new home's link with the new key", async () => {
    const { projectId, rao } = await guests.threeHomes("Key changed");
    const before = await (await sendByHand(projectId, rao.name, "Before")).read();
    use(new KeyRing(next, first.all));
    expect((await linksOf(projectId, rao.id)).map(({ url }) => url)).toEqual([before.url]);
    const after = await (await sendByHand(projectId, rao.name, "After")).read();
    expect(after).toEqual(before);
    expect(await opens(after.url)).toBe(true);

    const ahuja = await guests.household(projectId, {
      name: "Ahuja family",
      guests: [{ firstName: "Tara", lastName: "Ahuja", phone: "+91 98765 00302" }],
    });
    const theirs = await (await sendByHand(projectId, ahuja.name, "To Ahuja")).read();
    use(new KeyRing(next));
    expect((await linksOf(projectId, ahuja.id)).map(({ url }) => url)).toEqual([theirs.url]);
    expect(await opens(theirs.url)).toBe(true);
  });

  it("once the older key is gone, opens still for whoever has the link, and a message brings another", async () => {
    const { projectId, rao } = await guests.threeHomes("Key gone");
    const sent = await sendByHand(projectId, rao.name, "Before");
    const { url: old } = await sent.read();
    use(new KeyRing(next));
    expect(await linksOf(projectId, rao.id)).toMatchObject([{ url: null, state: "open" }]);
    expect(await opens(old)).toBe(true);
    // The words of a message that went out before have no link to show: the team makes the home a new one.
    expect((await sent.read()).status).toBe(409);

    const fresh = await (await sendByHand(projectId, rao.name, "After")).read();
    expect(fresh.status).toBe(200);
    expect(fresh.url).not.toBe(old);
    expect(await opens(fresh.url)).toBe(true);
    const states = (await linksOf(projectId, rao.id)).map(({ state, url }) => [state, url]);
    expect(states).toEqual([
      ["open", fresh.url],
      ["stopped", null],
    ]);
  });
});
