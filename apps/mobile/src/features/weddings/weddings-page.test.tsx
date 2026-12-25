import { staffPolicyPrincipal } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { requestReach } from "@ampm/policy";

import { TEAM_REQUESTS } from "@/features/wedding-requests/queue.format";
import { staffPlacesFor } from "@/navigation/staff-places";

import { setToday } from "../../test/clock";
import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, within } from "../../test/render";
import { openAt, resizeTo } from "../../test/sized-window";
import type * as SizedWindow from "../../test/sized-window";
import { WeddingsListScreen } from "./weddings-list-screen";
import {
  ok,
  OTHER_WEDDING_ID,
  PRIYA_ID,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
  weddingSummaryFixture,
  type WeddingsApi,
} from "./weddings.test-utils";

/* The weddings in the team's new look (D-361): one row of tools at a desk, the next wedding first on a phone. */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.requireActual<typeof SizedWindow>("../../test/sized-window").useSizedWindow,
}));

const LIST = "/projects-admin/weddings";
const PHONE = 390;

const TWO = {
  [LIST]: () =>
    ok({
      items: [
        weddingSummaryFixture({ changesToLookAt: 2 }),
        weddingSummaryFixture({ id: OTHER_WEDDING_ID, name: "Tara & Dev", datesTentative: true }),
      ],
      nextCursor: null,
    }),
};
const EMPTY = { [LIST]: () => ok({ items: [], nextCursor: null }) };

/** What the list last asked for. */
const lastAsked = ({ sent }: WeddingsApi): string =>
  sent
    .filter(({ path }) => path === LIST)
    .at(-1)
    ?.query.toString() ?? "";

interface Opened {
  readonly routes?: Parameters<typeof weddingsApi>[1];
  readonly window?: "phone" | "desktop";
}

async function open(me: MeResponse, { routes = TWO, window = "desktop" }: Opened = {}) {
  const api = weddingsApi(me, routes);
  await renderWithApi(
    <InNewLook me={me} window={window}>
      <WeddingsListScreen />
    </InNewLook>,
    api.fetch,
  );
  return api;
}

const pick = async (picker: string, option: string): Promise<void> => {
  await fireEvent.press(await screen.findByTestId(picker));
  await fireEvent.press(await screen.findByTestId(`${picker}-option-${option}`));
};

beforeEach(() => {
  setToday(TODAY);
  openAt(1440);
  mockPush.mockClear();
});

describe("at a desk", () => {
  it("is a table under one row, with what needs a look, and a row opens its wedding", async () => {
    await open(weddingsMe(["SA"]));
    const table = within(await screen.findByTestId("weddings-table"));
    expect(table.getAllByText("Planning")).toHaveLength(2);
    expect(table.getByText("2 changes to look at")).toBeOnTheScreen();
    expect(table.getByText("Dates not fixed")).toBeOnTheScreen();
    expect(screen.queryByTestId("weddings-views")).toBeNull();
    await fireEvent.press(screen.getByLabelText(/^Tara & Dev/));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]",
      params: { projectId: OTHER_WEDDING_ID },
    });
  });

  it("shows another kind, and those of one colleague or your own", async () => {
    const me = weddingsMe(["SA"]);
    const api = await open(me);
    await pick("weddings-show", "finished");
    expect(await screen.findByText("The latest comes first.")).toBeOnTheScreen();
    expect(lastAsked(api)).toContain("view=finished");
    await pick("weddings-run-by", PRIYA_ID);
    expect(lastAsked(api)).toContain(`view=finished&leadUserId=${PRIYA_ID}`);
    await pick("weddings-run-by", "me");
    expect(lastAsked(api)).toContain(`leadUserId=${me.principal.userId}`);
  });

  it("offers a role that cannot make a wedding only everyone's and its own, and asks for no names", async () => {
    const api = await open(weddingsMe(["FA"]));
    await fireEvent.press(await screen.findByTestId("weddings-run-by"));
    expect(await screen.findByTestId("weddings-run-by-option-me")).toBeOnTheScreen();
    expect(screen.queryByTestId(`weddings-run-by-option-${PRIYA_ID}`)).toBeNull();
    expect(screen.queryByTestId("weddings-new")).toBeNull();
    expect(api.sent.some(({ path }) => path.endsWith("/setup/leads"))).toBe(false);
  });

  it("is only their own for someone who works on some of them", async () => {
    await open(priyasMe());
    expect(await screen.findByRole("header", { name: "My weddings" })).toBeOnTheScreen();
    expect(screen.getByTestId("weddings-show")).toBeOnTheScreen();
    expect(screen.queryByTestId("weddings-run-by")).toBeNull();
  });

  it("says why there is none: none at all, none of yours, none a colleague runs", async () => {
    await open(weddingsMe(["SA"]), { routes: EMPTY });
    expect(await screen.findByTestId("weddings-none")).toBeOnTheScreen();
    await pick("weddings-run-by", "me");
    expect(await screen.findByText("You aren’t running a wedding")).toBeOnTheScreen();
    await pick("weddings-run-by", PRIYA_ID);
    expect(await screen.findByTestId("weddings-none-match")).toBeOnTheScreen();
  });
});

describe("on a phone", () => {
  const openOnPhone = (me: MeResponse) => {
    openAt(PHONE);
    return open(me, { window: "phone" });
  };

  it("puts the next wedding first, with its picture, and a row for each after it", async () => {
    await openOnPhone(weddingsMe(["SA"]));
    expect(await screen.findByTestId(`wedding-card-${WEDDING_ID}`)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "After that" })).toBeOnTheScreen();
    const row = within(screen.getByTestId(`wedding-row-${OTHER_WEDDING_ID}`));
    expect(row.getByText("In 98 days")).toBeOnTheScreen();
  });

  it("has a chip for each kind and for your own; those not to come are rows alone", async () => {
    const me = weddingsMe(["SA"]);
    const api = await openOnPhone(me);
    await fireEvent.press(await screen.findByTestId("weddings-view-mine"));
    expect(lastAsked(api)).toContain(`view=coming_up&leadUserId=${me.principal.userId}`);
    await fireEvent.press(screen.getByTestId("weddings-view-closing"));
    expect(lastAsked(api)).toContain("view=closing");
    expect(lastAsked(api)).not.toContain("leadUserId");
    expect(await screen.findByTestId(`wedding-row-${WEDDING_ID}`)).toBeOnTheScreen();
    expect(screen.queryByTestId(`wedding-card-${WEDDING_ID}`)).toBeNull();
  });

  it("keeps the colleague picked on a wider window, as a chip that lets go of them", async () => {
    const api = await open(weddingsMe(["SA"]));
    await pick("weddings-run-by", PRIYA_ID);
    await resizeTo(PHONE);
    await fireEvent.press(await screen.findByRole("button", { name: "Run by Priya Manager" }));
    expect(lastAsked(api)).not.toContain("leadUserId");
    expect(screen.queryByTestId("weddings-colleague")).toBeNull();
  });
});

it.each(["SA", "SM", "HT", "PM", "CD", "VC", "RG", "HL", "FA"] as const)(
  "needs no door to the families' requests: %s has them in the menu",
  (role) => {
    const me = weddingsMe([role]);
    const principal = staffPolicyPrincipal(me);
    const mayRead = principal && Object.values(requestReach(principal, "read")).some(Boolean);
    const pages = staffPlacesFor(me).flatMap((place) => place.pages.map(({ href }) => href));
    expect(pages.includes(TEAM_REQUESTS)).toBe(Boolean(mayRead));
  },
);
