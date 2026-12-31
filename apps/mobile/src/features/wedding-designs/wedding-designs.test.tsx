import type { MeResponse } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { ON_IT, SANGEET } from "../wedding-functions/wedding-functions.test-utils";
import {
  failure,
  ok,
  PRIYA_ID,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { WeddingDesigns } from "./wedding-designs";
import {
  AGREED,
  AWAY,
  CHITRA,
  DESIGNS,
  designsApi,
  DRAFTED,
  EVERY,
  NEW_ID,
  NOT_STARTED,
  WITH_FAMILY,
} from "./wedding-designs.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <WeddingDesigns wedding={weddingFixture()} />;
const card = ({ id }: { readonly id: string }) => within(screen.getByTestId(`design-${id}`));
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const hrefOf = (designId: string) => ({
  pathname: "/weddings/[projectId]/designs/[designId]",
  params: { projectId: WEDDING_ID, designId },
});

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the Designs tab (TW-40, D-336)", () => {
  it.each([1440, 390])("shows what waits for the family first, at %i wide", async (width) => {
    mockWindow.width = width;
    const oldestFirst = [AGREED, DRAFTED, WITH_FAMILY, NOT_STARTED, AWAY];
    await renderWithApi(page, designsApi(priyasMe(), oldestFirst).fetch);
    await screen.findByTestId(`design-${WITH_FAMILY.id}`);
    for (const text of [
      "Sangeet stage",
      "With the family",
      "Version 2. Décor drawing, for Sangeet",
      "Shared 6 November. They have until 13 November.",
      "One note from the team",
    ]) {
      expect(card(WITH_FAMILY).getByText(text)).toBeOnTheScreen();
    }
    const shown = screen.getAllByTestId(/^design-018f/).map(({ props }) => props.testID as string);
    expect(shown[0]).toBe(`design-${WITH_FAMILY.id}`);
    expect(screen.getByText(/ 4 designs, 1 with the family$/)).toBeOnTheScreen();
    expect(card(AGREED).getByText("Approved 4 Nov")).toBeOnTheScreen();
    expect(card(DRAFTED).getByText("Only the team sees it")).toBeOnTheScreen();
    expect(card(NOT_STARTED).getByText(/^Not started\. /)).toBeOnTheScreen();
  });

  it("opens one from its panel", async () => {
    await renderWithApi(page, designsApi(priyasMe()).fetch);
    await press(`design-${AGREED.id}`);
    expect(mockPush).toHaveBeenLastCalledWith(hrefOf(AGREED.id));
  });

  it("keeps those put away out of the way until they are asked for", async () => {
    await renderWithApi(page, designsApi(priyasMe()).fetch);
    await screen.findByTestId(`design-${WITH_FAMILY.id}`);
    expect(screen.queryByText("The first mandap")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "One put away" }));
    expect(card(AWAY).getByText("Put away")).toBeOnTheScreen();
  });

  it("asks for the first one when there are none", async () => {
    await renderWithApi(page, designsApi(priyasMe(), []).fetch);
    expect(await screen.findByText("No designs yet")).toBeOnTheScreen();
    // One gold button: the page's own is left to the empty page.
    expect(screen.queryByTestId("design-add")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Add a design" }));
    expect(await screen.findByTestId("design-title")).toBeOnTheScreen();
  });

  it("says so and tries again when they did not load", async () => {
    const routes = { [DESIGNS]: () => failure("internal", 500) };
    await renderWithApi(page, designsApi(priyasMe(), [], routes).fetch);
    expect(await screen.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
  });

  it("says nothing goes to the family while the wedding is on hold", async () => {
    const hold = { reason: "A death", clientMessage: null, statusBefore: "planning" } as const;
    const held = weddingFixture({ status: "on_hold", hold });
    await renderWithApi(<WeddingDesigns wedding={held} />, designsApi(priyasMe()).fetch);
    expect(await screen.findByText(/^You can work on its designs\./)).toBeOnTheScreen();
    expect(screen.getByTestId("design-add")).toBeOnTheScreen();
  });
});

describe("who sees it", () => {
  const staff = (role: MeResponse["roles"][number]) => weddingsMe([role], ON_IT);

  it.each(["HL", "VC", "RG"] as const)("lets %s look, and add none", async (role) => {
    await renderWithApi(page, designsApi(staff(role)).fetch);
    expect(await screen.findByTestId(`design-${WITH_FAMILY.id}`)).toBeOnTheScreen();
    expect(screen.queryByTestId("design-add")).toBeNull();
  });

  it("lets the Creative lead add one", async () => {
    await renderWithApi(page, designsApi(staff("CD")).fetch);
    expect(await screen.findByTestId("design-add")).toBeOnTheScreen();
  });

  it("asks for nothing for somebody it isn't for", async () => {
    const api = designsApi(staff("FA"));
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("Designs aren’t part of your role")).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path === DESIGNS)).toBe(false);
  });

  it("adds none to a finished wedding", async () => {
    const closed = weddingFixture({ status: "closed" });
    await renderWithApi(<WeddingDesigns wedding={closed} />, designsApi(priyasMe()).fetch);
    await screen.findByTestId(`design-${WITH_FAMILY.id}`);
    expect(screen.queryByTestId("design-add")).toBeNull();
  });
});

describe("adding one", () => {
  it("asks for a name, offers the reader as its owner, and goes on to it", async () => {
    const api = designsApi(priyasMe());
    await renderWithApi(page, api.fetch);
    await press("design-add");
    await press("design-submit");
    expect(await screen.findAllByText(/Give it a name/)).not.toHaveLength(0);
    expect(written(api)).toEqual([]);

    await fireEvent.changeText(screen.getByTestId("design-title"), " Haldi canopy ");
    await press("design-function");
    await fireEvent.press(await screen.findByRole("radio", { name: /Sangeet/ }));
    await press("design-submit");
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(hrefOf(NEW_ID)));
    const [sent] = written(api);
    expect(sent).toMatchObject({
      method: "POST",
      path: DESIGNS,
      body: {
        title: "Haldi canopy",
        category: "render",
        functionId: SANGEET.id,
        ownerUserId: PRIYA_ID,
        brief: null,
      },
    });
  });

  it("puts the server's word on who works on it under that field", async () => {
    const message = "Chitra Rao isn’t on this wedding any more";
    const routes = {
      [DESIGNS]: (init?: RequestInit) =>
        init?.method === "POST"
          ? failure("validation_failed", 400, "Validation failed", [
              { path: "ownerUserId", message },
            ])
          : ok({ items: [] }),
    };
    await renderWithApi(page, designsApi(priyasMe(), EVERY, routes).fetch);
    await fireEvent.press(await screen.findByRole("button", { name: "Add a design" }));
    await fireEvent.changeText(await screen.findByTestId("design-title"), "Haldi canopy");
    await press("design-owner");
    await fireEvent.press(await screen.findByRole("radio", { name: CHITRA.name }));
    await press("design-submit");
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.getByTestId("design-title")).toBeOnTheScreen();
  });
});
