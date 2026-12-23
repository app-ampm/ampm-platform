import type { ProposalCommentPage } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { NOBODY } from "./functions-suite.js";
import { startVendorOptions, type VendorOptionsSuite } from "./vendor-options-suite.js";
import { CLIENT, FA, PM, SA } from "./vendors-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

const ASKS = { body: "Do they bring their own lights?" };
const ANSWERS = { body: "They do, and a silent generator." };

/**
 * What a family and AMPM say to each other about one vendor (CP-27, TW-38, D-333; permission-matrix §5.9 and §6): its
 * two representatives, and the wedding's own Project Manager and Vendor Coordinator with the Super Admin.
 */
describe("The conversation about a vendor (e2e)", () => {
  let options: VendorOptionsSuite;
  let id: string;
  let kiara: Login;
  let asha: Login;
  let coordinator: Login;

  beforeAll(async () => {
    options = await startVendorOptions("E2E-VendorTalk");
    id = await options.wedding("Talk");
    kiara = await options.approver("talk-k", id);
    asha = await options.suite.family("talk-a", id);
    coordinator = await options.suite.staff("talk-vc", "vendor_coordinator", id);
  });
  afterAll(async () => options.suite.close());

  const theirs = (who: Login, optionId: string, body?: object, projectId = id) =>
    options.own(who, body ? "post" : "get", projectId, `/${optionId}/comments`, body);
  const ours = (subject: string, optionId: string, body?: object, projectId = id) =>
    options.at(subject, body ? "post" : "get", projectId, `/${optionId}/comments`, body);
  const isAwaiting = async (subject: string, optionId: string) =>
    (await options.list(subject, id)).find((option) => option.id === optionId)?.isAwaitingReply;

  it("goes both ways, and each side hears of the other", async () => {
    const option = await options.sent(id, "Both Ways");
    expect((await theirs(asha, option.id, ASKS)).status).toBe(201);
    const pm = await options.suite.userId(PM);
    expect(await options.notices(pm, "vendor.written", id)).toBe(1);
    // Who offered it hears only while they are on the wedding, where the conversation is.
    const outside = await options.suite.userId(options.vc);
    expect(await options.notices(outside, "vendor.written", id)).toBe(0);
    expect(await isAwaiting(PM, option.id)).toBe(true);
    expect(await isAwaiting(FA, option.id)).toBe(false);

    expect((await ours(coordinator.subject, option.id, ANSWERS)).status).toBe(201);
    expect(await isAwaiting(PM, option.id)).toBe(false);
    for (const { userId } of [kiara, asha]) {
      expect(await options.notices(userId, "vendor.message", option.id)).toBe(1);
    }
    await theirs(kiara, option.id, { body: "Good, thank you." });
    expect(await options.notices(coordinator.userId, "vendor.written", id)).toBe(1);

    const page = (await theirs(kiara, option.id)).body.data as ProposalCommentPage;
    expect(page.items.map(({ body, author }) => [author.side, body])).toEqual([
      ["client", ASKS.body],
      ["ampm", ANSWERS.body],
      ["client", "Good, thank you."],
    ]);
    expect((await ours(SA, option.id)).body.data).toEqual(page);
  });

  it("is not told to somebody of the family who has said nothing and cannot answer", async () => {
    const option = await options.sent(id, "Quiet Reader");
    await ours(PM, option.id, ANSWERS);
    expect(await options.notices(kiara.userId, "vendor.message", option.id)).toBe(1);
    expect(await options.notices(asha.userId, "vendor.message", option.id)).toBe(0);
  });

  it("is for the wedding's own family and team, and absent for everyone else", async () => {
    const option = await options.sent(id, "Private Talk");
    const { suite } = options;
    const creative = await suite.staff("talk-cd", "creative", id);
    const hospitality = await suite.staff("talk-hl", "hospitality", id);
    // They read the wedding's vendors, and not what is said about them.
    for (const subject of [options.vc, FA, creative.subject, hospitality.subject]) {
      expect((await ours(subject, option.id)).status, subject).toBe(404);
      expect((await ours(subject, option.id, ANSWERS)).status, subject).toBe(404);
    }
    const stranger = await options.approver("talk-s", await options.wedding("Talk Strangers"));
    expect((await theirs(stranger, option.id)).status).toBe(404);
    expect((await theirs(stranger, option.id, ASKS)).status).toBe(404);
    expect((await ours(CLIENT, option.id)).status).toBe(404);
    expect((await ours(PM, NOBODY)).status).toBe(404);

    const { id: vendorId } = await options.vendors.add("Not Yet Sent");
    const [unsent] = await options.offer(id, [vendorId]);
    expect((await theirs(kiara, unsent?.id ?? "")).status).toBe(404);
    expect((await ours(PM, unsent?.id ?? "", ANSWERS)).status).toBe(404);
  });

  it("closes when the vendor is off the wedding, and stays to be read", async () => {
    const option = await options.sent(id, "Closed Talk");
    await theirs(kiara, option.id, ASKS);
    await options.answer(kiara, id, option.id, { decision: "declined" });
    expect((await theirs(kiara, option.id, ASKS)).status).toBe(409);
    expect((await ours(PM, option.id, ANSWERS)).status).toBe(409);
    expect((await theirs(kiara, option.id)).body.data.items).toHaveLength(1);
  });

  it("waits while the wedding is on hold, for the family", async () => {
    const held = await options.wedding("Talk Held");
    const maya = await options.approver("talk-m", held);
    const option = await options.sent(held, "Held Talk");
    await options.suite.call(SA, "post", `${WEDDINGS}/${held}/hold`, { reason: "They asked" });
    expect((await theirs(maya, option.id, ASKS, held)).status).toBe(409);
    expect((await ours(PM, option.id, ANSWERS, held)).status).toBe(201);
  });
});
