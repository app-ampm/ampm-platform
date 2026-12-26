import type { MeResponse, WeddingTeamMember } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { WeddingScreen } from "./wedding-screen";
import {
  ok,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
  written,
} from "./weddings.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

const WEDDING = `/projects-admin/weddings/${WEDDING_ID}`;
const ZOYA_ID = "018f0000-0000-7000-8000-0000000f0001";

const page = <WeddingScreen projectId={WEDDING_ID} section="people" />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

beforeEach(() => setToday(TODAY));

describe("who opens the guests’ identity documents (P-5)", () => {
  const rsvp: WeddingTeamMember = {
    ...{ userId: ZOYA_ID, name: "Zoya Khan", roleNames: ["RSVP / Guest Team"] },
    ...{ isLead: false, canLead: false, seesEveryWedding: false },
    ...{ mayBeGivenIdentity: true, readsIdentity: false },
  };
  const on = { features: ["weddings", "guests"] };
  const show = async (me: MeResponse, member: WeddingTeamMember) => {
    const answered = { ...member, readsIdentity: !member.readsIdentity };
    const api = weddingsApi(me, {
      [`${WEDDING}/team`]: () => ok({ items: [member] }),
      [`${WEDDING}/family`]: () => ok({ items: [] }),
      [`${WEDDING}/team/${ZOYA_ID}/identity`]: () => ok({ items: [answered] }),
    });
    await renderWithApi(page, api.fetch);
    return api;
  };

  it("is the Super Admin's to say, one person at a time", async () => {
    const api = await show(weddingsMe(["SA"], on), rsvp);
    await press(`team-${ZOYA_ID}-change`);
    expect(await screen.findByText(/on this wedding only\. We tell every/)).toBeOnTheScreen();
    await press("team-identity");
    expect(await screen.findByText("Zoya Khan can open identity documents")).toBeOnTheScreen();
    expect(
      await screen.findByText("RSVP / Guest Team. Opens identity documents"),
    ).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { method: "PUT", path: `${WEDDING}/team/${ZOYA_ID}/identity`, body: { isAllowed: true } },
    ]);
  });

  it("is taken back the same way, from whoever runs the wedding too", async () => {
    const lead = { ...rsvp, isLead: true, canLead: true, readsIdentity: true };
    const api = await show(weddingsMe(["SA"], on), lead);
    expect(
      within(await screen.findByTestId(`team-${ZOYA_ID}`)).getByText("Runs it"),
    ).toBeOnTheScreen();
    await press(`team-${ZOYA_ID}-change`);
    await press("team-identity");
    expect(
      await screen.findByText("Zoya Khan can’t open identity documents any more"),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("team-remove")).toBeNull();
    expect(written(api)).toMatchObject([{ body: { isAllowed: false } }]);
  });

  it.each([
    ["a Project Manager", priyasMe(), rsvp],
    ["a role that opens none", weddingsMe(["SA"], on), { ...rsvp, mayBeGivenIdentity: false }],
    ["the guests switched off", weddingsMe(["SA"]), rsvp],
  ])("is not offered with %s", async (_why, me, member) => {
    await show({ ...me }, member);
    await press(`team-${ZOYA_ID}-change`);
    expect(await screen.findByTestId("team-remove")).toBeOnTheScreen();
    expect(screen.queryByTestId("team-identity")).toBeNull();
  });
});
