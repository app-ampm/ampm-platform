import { setAccessToken } from "@/lib/session";

import { setToday } from "../../test/clock";
import { screen } from "../../test/render";
import { renderWithApi } from "../../test/api";
import { answeredBy, LUMEN, VENDORS_PATH } from "../family-vendors/family-vendors.fixtures";
import { jsonResponse, ME_SUBSCRIBER, portalApi, type Handler } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingScreen } from "../portal/wedding-screen";
import type { OwnWeddingPart } from "./own-wedding-screen";
import { onWedding, OWN_WEDDING } from "./own-weddings.fixtures";

/* The parts of a wedding that AMPM has closed: they are read, and promise nothing that is still to come (CP-41). */

jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
);

const data = (value: unknown) => () => jsonResponse({ data: value });
const NOTHING = data({ items: [] });
const ITS = `GET /projects/weddings/${OWN_WEDDING.id}`;
const FINISHED = { status: "closed", closedOn: "2027-03-01", readUntil: "2028-03-01" } as const;

const show = (
  section: OwnWeddingPart,
  wedding: object = FINISHED,
  extra: Readonly<Record<string, Handler>> = {},
) =>
  renderWithApi(
    <WeddingScreen section={section} />,
    portalApi(onWedding(ME_SUBSCRIBER), {
      "GET /projects/weddings": data({ items: [{ ...OWN_WEDDING, ...wedding }] }),
      ...Object.fromEntries(
        ["designs", "invitations", "vendors", "vendor-proposals", "functions", "files"].map(
          (part) => [`${ITS}/${part}`, NOTHING],
        ),
      ),
      ...extra,
    }),
  );

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2027-04-22T06:30:00.000Z");
});

describe("a part of a finished wedding that nothing was shared in", () => {
  it.each([
    ["programme", "No functions were shared here"],
    ["designs", "No designs were shared here"],
    ["menus", "No menus were shared here"],
    ["vendors", "No vendors were shared here"],
    ["guests", "No guest numbers were shared here"],
    ["invitations", "No invitations were shared here"],
  ] as const)("says so, and not that they come (%s)", async (section, title) => {
    await show(section);
    expect(await screen.findByText(title)).toBeOnTheScreen();
    expect(screen.queryByText(/show here once|until you say yes|before you say yes/)).toBeNull();
  });

  it("still says when they come, while the wedding is ahead", async () => {
    await show("designs", {});
    expect(
      await screen.findByText("Your designs show here once we share the first"),
    ).toBeOnTheScreen();
    expect(screen.getByText("Nothing is made until you say yes to it.")).toBeOnTheScreen();
  });
});

it("waits for no price of a vendor once the wedding is finished", async () => {
  const chosen = data({ items: [answeredBy(LUMEN, "selected")] });
  await show("vendors", FINISHED, { [`GET ${VENDORS_PATH}`]: chosen });
  expect(await screen.findByText("No price was shared here.")).toBeOnTheScreen();
  expect(screen.queryByText(/You only choose/)).toBeNull();
});
