import type { WeddingFamilyOption, WeddingRepresentative, WeddingTeamMember } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { WeddingScreen } from "./wedding-screen";
import {
  failure,
  ok,
  PRIYA_ID,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsApi,
  weddingsMe,
  written,
} from "./weddings.test-utils";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: mockReplace }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const WEDDING = `/projects-admin/weddings/${WEDDING_ID}`;
const ZOYA_ID = "018f0000-0000-7000-8000-0000000f0001";
const KIRAN_ID = "018f0000-0000-7000-8000-0000000f0002";
const RAKESH_ID = "018f0000-0000-7000-8000-0000000f0003";
const CONTACT_ID = "018f0000-0000-7000-8000-0000000f0004";

const PRIYA: WeddingTeamMember = {
  userId: PRIYA_ID,
  name: "Priya Manager",
  isLead: true,
  roleNames: ["Project Manager"],
  canLead: true,
  seesEveryWedding: false,
  mayBeGivenIdentity: false,
  readsIdentity: false,
};
const ZOYA: WeddingTeamMember = {
  userId: ZOYA_ID,
  name: "Zoya Khan",
  isLead: false,
  roleNames: ["Production"],
  canLead: false,
  seesEveryWedding: false,
  mayBeGivenIdentity: false,
  readsIdentity: false,
};
const RAKESH: WeddingRepresentative = {
  userId: RAKESH_ID,
  name: "Rakesh Sharma",
  clientSide: "bride",
  relation: "Father of the bride",
  email: "rakesh@example.com",
  phone: "+919876543210",
  status: "invited",
  invitedAt: "2026-11-03T06:30:00.000Z",
  keepsSignIn: false,
};
const KABIR: WeddingFamilyOption = {
  contactId: CONTACT_ID,
  name: "Kabir Sethi",
  relation: "Groom",
  email: "kabir@example.com",
  phone: null,
  signIn: "none",
};

const page = <WeddingScreen projectId={WEDDING_ID} section="people" />;

/** The people's own routes over the wedding's; each write answers with what stands after it. */
const people = (
  team: readonly WeddingTeamMember[] = [PRIYA, ZOYA],
  family: readonly WeddingRepresentative[] = [RAKESH],
) => ({
  [`${WEDDING}/team`]: () => ok({ items: team }),
  [`${WEDDING}/team/options`]: () =>
    ok({ items: [{ id: KIRAN_ID, name: "Kiran Rao", roleNames: ["Vendor Coordinator"] }] }),
  [`${WEDDING}/team/${ZOYA_ID}`]: () => ok({ items: [PRIYA] }),
  [`${WEDDING}/family`]: (init?: RequestInit) =>
    ok(init?.method === "POST" ? { items: family, invitation: "sent" } : { items: family }),
  [`${WEDDING}/family/options`]: () => ok({ items: [KABIR] }),
  [`${WEDDING}/family/${RAKESH_ID}`]: () => ok({ items: [] }),
  [`${WEDDING}/family/${RAKESH_ID}/invite-again`]: () =>
    ok({ items: family, invitation: "not_sent" }),
});

const team = () => screen.findByTestId("wedding-team");
const family = () => screen.findByTestId("wedding-family");
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const choose = async (field: string, name: string) => {
  await press(field);
  await fireEvent.press(await screen.findByRole("radio", { name: new RegExp(name) }));
};

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockReplace.mockClear();
});

describe("the People tab (TW-33)", () => {
  it.each([1440, 390])("shows AMPM's team and the family's own, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), people()).fetch);
    expect(await within(await team()).findByText("Priya Manager")).toBeOnTheScreen();
    const priya = await screen.findByTestId(`team-${PRIYA_ID}`);
    expect(within(priya).getByText("Priya Manager")).toBeOnTheScreen();
    expect(within(await team()).getByText("Runs it")).toBeOnTheScreen();
    expect(screen.queryByTestId(`team-${PRIYA_ID}-change`)).toBeNull();
    await screen.findByTestId(`family-${RAKESH_ID}`);
    const theirs = within(await family());
    expect(theirs.getByText("Father of the bride")).toBeOnTheScreen();
    expect(theirs.getByText("Invited 3 November")).toBeOnTheScreen();
  });

  it("moves between the tabs in place", async () => {
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), people()).fetch);
    await team();
    await fireEvent.press(await screen.findByText("Overview"));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]",
      params: { projectId: WEDDING_ID },
    });
  });

  it("shows Sales the family alone, with nobody to take off", async () => {
    const sales = weddingsApi(weddingsMe(["SM"]), people());
    await renderWithApi(page, sales.fetch);
    await family();
    await press(`family-${RAKESH_ID}-change`);
    expect(await screen.findByTestId("representative-invite-again")).toBeOnTheScreen();
    expect(screen.queryByTestId("representative-remove")).toBeNull();
    expect(screen.queryByTestId("wedding-team")).toBeNull();
    expect(sales.sent.some(({ path }) => path === `${WEDDING}/team`)).toBe(false);
  });

  it("has no People tab for a role with neither list", async () => {
    await renderWithApi(page, weddingsApi(weddingsMe(["FA"]), people()).fetch);
    expect(
      await screen.findByText("Who is on this wedding isn’t part of your role"),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-tabs-people")).toBeNull();
  });

  it("lets nobody new onto a finished wedding", async () => {
    const closed = { ...people(), [WEDDING]: () => ok(weddingFixture({ status: "closed" })) };
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), closed).fetch);
    await screen.findByTestId(`family-${RAKESH_ID}`);
    expect(screen.queryByTestId("wedding-team-add")).toBeNull();
    expect(screen.queryByTestId("wedding-family-add")).toBeNull();
  });

  it("says when a list did not load, without taking the other with it", async () => {
    const routes = { ...people(), [`${WEDDING}/team`]: () => failure("internal_error", 500) };
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), routes).fetch);
    expect(await screen.findByTestId(`family-${RAKESH_ID}`)).toBeOnTheScreen();
    // Its title alone is on the card while it loads too, and that one goes.
    expect(await screen.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
    expect(screen.getByText("Our team")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-team")).toBeNull();
  });
});

describe("AMPM's team", () => {
  it("puts someone on it, once they are chosen", async () => {
    const api = weddingsApi(weddingsMe(["SA"]), people());
    await renderWithApi(page, api.fetch);
    await press("wedding-team-add");
    await press("team-submit");
    expect(await screen.findByText("Choose who it is")).toBeOnTheScreen();
    await choose("team-who", "Kiran Rao");
    await press("team-submit");
    expect(await screen.findByText("Kiran Rao is on the team")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { method: "POST", path: `${WEDDING}/team`, body: { userId: KIRAN_ID } },
    ]);
  });

  it("takes someone off, and keeps the sheet when that is refused", async () => {
    let isRefused = true;
    const api = weddingsApi(weddingsMe(["SA"]), {
      ...people(),
      [`${WEDDING}/team/${ZOYA_ID}`]: () =>
        isRefused
          ? failure("conflict", 409, "This team changed meanwhile; reload it")
          : ok({ items: [PRIYA] }),
    });
    await renderWithApi(page, api.fetch);
    await press(`team-${ZOYA_ID}-change`);
    // Production cannot run a wedding, so that is not offered.
    expect(
      await screen.findByText("They lose this wedding at once. What they did stays."),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("team-hand-over")).toBeNull();
    await press("team-remove");
    expect(await screen.findByText("This team changed meanwhile; reload it")).toBeOnTheScreen();
    isRefused = false;
    await press("team-remove");
    expect(await screen.findByText("Zoya Khan is off the team")).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByTestId(`team-${ZOYA_ID}`)).toBeNull());
  });

  it("gives the wedding to one who can run it", async () => {
    const other = { ...ZOYA, canLead: true, roleNames: ["Project Manager"] };
    const api = weddingsApi(weddingsMe(["SA"]), people([PRIYA, other]));
    await renderWithApi(page, api.fetch);
    await press(`team-${ZOYA_ID}-change`);
    expect(
      await screen.findByText("They take it over from Priya Manager, who stays on the team."),
    ).toBeOnTheScreen();
    await press("team-hand-over");
    expect(await screen.findByText("Zoya Khan runs this wedding now")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { method: "PATCH", path: WEDDING, body: { projectLeadUserId: ZOYA_ID } },
    ]);
  });

  it("sends a Project Manager who takes themself off back to their weddings", async () => {
    const lead = { ...ZOYA, isLead: true, canLead: true };
    const priya = { ...PRIYA, isLead: false };
    const api = weddingsApi(priyasMe(), {
      ...people([lead, priya]),
      [`${WEDDING}/team/${PRIYA_ID}`]: () => ok({ items: [lead] }),
    });
    await renderWithApi(page, api.fetch);
    await press(`team-${PRIYA_ID}-change`);
    await press("team-remove");
    expect(await screen.findByText("You’re off the team")).toBeOnTheScreen();
    expect(mockReplace).toHaveBeenCalledWith("/weddings");
  });
});

describe("the family's representatives", () => {
  it("invites one of the client's people, for the only side left, with what was missing", async () => {
    const api = weddingsApi(weddingsMe(["SA"]), people());
    await renderWithApi(page, api.fetch);
    await screen.findByTestId(`family-${RAKESH_ID}`);
    await press("wedding-family-add");
    expect(await screen.findByText("They’ll speak for the groom’s side.")).toBeOnTheScreen();
    await choose("representative-who", "Kabir Sethi");
    expect(await screen.findByText("The invitation goes to kabir@example.com.")).toBeOnTheScreen();
    expect(screen.queryByTestId("representative-email")).toBeNull();
    await press("representative-submit");
    expect(
      await screen.findByText("Enter their mobile: they sign in with a code sent to it"),
    ).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("representative-phone"), "9876501234");
    await press("representative-submit");
    expect(await screen.findByText("Kabir Sethi has been invited")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      {
        path: `${WEDDING}/family`,
        body: {
          kind: "contact",
          contactId: CONTACT_ID,
          clientSide: "groom",
          phone: "+919876501234",
        },
      },
    ]);
  });

  it("says beside the field why someone new was refused, and keeps what was typed", async () => {
    const refusal = () =>
      failure("validation_failed", 400, "Check the form", [
        { path: "email", message: "Someone else already has this email" },
      ]);
    const api = weddingsApi(weddingsMe(["SA"]), {
      ...people([PRIYA], []),
      [`${WEDDING}/family`]: (init) => (init?.method === "POST" ? refusal() : ok({ items: [] })),
    });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("Nobody can see this wedding yet.")).toBeOnTheScreen();
    await press("wedding-family-add");
    await choose("representative-who", "Someone else");
    await choose("representative-side", "The bride’s side");
    await fireEvent.changeText(screen.getByTestId("representative-name"), "Meena");
    await fireEvent.changeText(screen.getByTestId("representative-relation"), "Mother");
    await fireEvent.changeText(screen.getByTestId("representative-email"), "m@example.com");
    await fireEvent.changeText(screen.getByTestId("representative-phone"), "9876501234");
    await press("representative-submit");
    expect(await screen.findByText("Someone else already has this email")).toBeOnTheScreen();
    expect(screen.getByTestId("representative-name")).toHaveProp("value", "Meena");
  });

  it("asks for nobody else once both sides have someone", async () => {
    const groom = { ...RAKESH, userId: KIRAN_ID, clientSide: "groom" as const };
    await renderWithApi(
      page,
      weddingsApi(weddingsMe(["SA"]), people([PRIYA], [RAKESH, groom])).fetch,
    );
    await screen.findByTestId(`family-${KIRAN_ID}`);
    expect(screen.queryByTestId("wedding-family-add")).toBeNull();
  });

  it("sends an unopened invitation again, and says when it did not go", async () => {
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), people()).fetch);
    await press(`family-${RAKESH_ID}-change`);
    await press("representative-invite-again");
    expect(await screen.findByText(/invitation to Rakesh Sharma didn’t go out/)).toBeOnTheScreen();
  });

  it("says what taking them off does before it is done", async () => {
    const active = { ...RAKESH, status: "active" as const };
    const api = weddingsApi(weddingsMe(["SA"]), people([PRIYA], [active]));
    await renderWithApi(page, api.fetch);
    await press(`family-${RAKESH_ID}-change`);
    expect(await screen.findByText(/their sign-in ends with it/)).toBeOnTheScreen();
    expect(screen.queryByTestId("representative-invite-again")).toBeNull();
    await press("representative-remove");
    expect(await screen.findByText("Rakesh Sharma is off the wedding")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { method: "DELETE", path: `${WEDDING}/family/${RAKESH_ID}` },
    ]);
  });
});
