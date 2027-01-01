import type { MeResponse } from "@ampm/core";

import { failure } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { VendorOptionScreen } from "../wedding-vendors/vendor-option-screen";
import { CHOSEN, KABIR, ON_IT, WAITING } from "../wedding-vendors/wedding-vendors.test-utils";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";
import {
  ALBUM,
  AT_WORK,
  DELIVERABLES,
  deliveryApi,
  HERE,
  RIGHT,
  TEASER,
  UNDER_CONTRACT,
  VENDOR,
} from "./vendor-delivery.test-utils";

/* What a vendor brings to a wedding, on its page there (TW-63, D-335). */

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <VendorOptionScreen projectId={WEDDING_ID} optionId={CHOSEN.id} />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const row = async (id: string) => within(await screen.findByTestId(`deliverable-${id}`));
const as = (role: "VC" | "HL" | "FA" | "CD" | "SA"): MeResponse => weddingsMe([role], ON_IT);
const asked = ({ sent }: WeddingsApi, path: string) => sent.some((each) => each.path === path);

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
});

describe("the list", () => {
  it.each([1440, 390])("says what each is, by when, and that one is late, at %i", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, deliveryApi(priyasMe()).fetch);
    const teaser = await row(TEASER.id);
    expect(teaser.getByText("A film for the invitation")).toBeOnTheScreen();
    expect(teaser.getByText("Sangeet. Due Wed 4 November 2026 at 18:00")).toBeOnTheScreen();
    expect(teaser.getByText("Under way")).toBeOnTheScreen();
    expect(teaser.getByText("Two days late")).toBeOnTheScreen();
    expect(teaser.getByText("One minute, with music.")).toBeOnTheScreen();
    const album = await row(ALBUM.id);
    expect(album.getByText("Not started")).toBeOnTheScreen();
    expect(album.queryByText(/late$/)).toBeNull();
    expect(screen.getByText("0 of 2 accepted")).toBeOnTheScreen();
  });

  it("says what it is for before anything is on it, and tries again when it did not load", async () => {
    await renderWithApi(page, deliveryApi(priyasMe(), AT_WORK, { items: [] }).fetch);
    expect(await screen.findByText(/^Nothing listed yet\./)).toBeOnTheScreen();
    expect(screen.queryByTestId("finish-vendor")).toBeNull();
    await screen.unmount();
    const routes = { [DELIVERABLES]: () => failure("internal", 500) };
    await renderWithApi(page, deliveryApi(priyasMe(), AT_WORK, { routes }).fetch);
    expect(await screen.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
    expect(screen.getByText("What they bring")).toBeOnTheScreen();
  });

  it("is there only once the family chose them, and only for who has a part in it", async () => {
    const early = deliveryApi(priyasMe(), { ...WAITING, id: CHOSEN.id });
    await renderWithApi(page, early.fetch);
    await screen.findByRole("header", { name: "Second Shutter" });
    expect(asked(early, DELIVERABLES)).toBe(false);
    await screen.unmount();
    const finance = deliveryApi(as("FA"));
    await renderWithApi(page, finance.fetch);
    await screen.findByTestId("vendor-papers");
    expect(asked(finance, DELIVERABLES)).toBe(false);
    expect(screen.queryByTestId("vendor-delivery")).toBeNull();
  });
});

describe("who may do what", () => {
  const every = [TEASER, HERE, RIGHT];
  const buttons = async (id: string) => {
    const shown = await row(id);
    return shown.queryAllByRole("button").map((button) => button.props.accessibilityLabel);
  };

  it.each([
    [
      "the Project Manager",
      priyasMe,
      ["Mark as delivered", "Edit"],
      ["Accept", "Not delivered yet", "Send it back", "Edit"],
      ["Send it back"],
    ],
    [
      "the Vendor Coordinator",
      () => as("VC"),
      ["Mark as delivered", "Edit"],
      ["Not delivered yet", "Edit"],
      [],
    ],
    ["Hospitality", () => as("HL"), ["Mark as delivered"], [], []],
    ["the Creative Director", () => as("CD"), [], [], []],
    [
      "the Super Admin",
      () => as("SA"),
      ["Mark as delivered", "Edit", "Take off"],
      ["Not delivered yet", "Edit", "Take off"],
      ["Take off"],
    ],
  ])("%s", async (_who, me, onTeaser, onHere, onRight) => {
    await renderWithApi(page, deliveryApi(me(), AT_WORK, { items: every }).fetch);
    const said = (labels: readonly string[], title: string) =>
      labels.map((label) => `${label}: ${title}`);
    expect(await buttons(TEASER.id)).toEqual(said(onTeaser, TEASER.title));
    expect(await buttons(HERE.id)).toEqual(said(onHere, HERE.title));
    expect(await buttons(RIGHT.id)).toEqual(said(onRight, RIGHT.title));
  });

  it("changes nothing once they are finished", async () => {
    const finished = { at: "2026-11-05T06:30:00.000Z", by: KABIR };
    const done = { ...AT_WORK, status: "completed" as const };
    await renderWithApi(page, deliveryApi(priyasMe(), done, { items: every, finished }).fetch);
    expect(
      await screen.findByText("Finished on 5 November, as Kabir Malhotra said."),
    ).toBeOnTheScreen();
    expect(await buttons(TEASER.id)).toEqual([]);
    expect(screen.queryByTestId("deliverable-add")).toBeNull();
  });
});

describe("changing it", () => {
  it("adds something by its name, for the whole wedding unless a function is chosen", async () => {
    const api = deliveryApi(as("VC"));
    await renderWithApi(page, api.fetch);
    await press("deliverable-add");
    await press("deliverable-save");
    expect(await screen.findByText("Say what they bring")).toBeOnTheScreen();
    await type("deliverable-title", " Forty prints ");
    await press("deliverable-save");
    await waitFor(() => expect(screen.queryByTestId("deliverable-title")).toBeNull());
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "POST",
        path: DELIVERABLES,
        body: {
          title: "Forty prints",
          functionId: null,
          dueDate: null,
          dueTime: null,
          notes: null,
        },
      }),
    ]);
  });

  it("sends only what changed of one", async () => {
    const api = deliveryApi(as("VC"));
    await renderWithApi(page, api.fetch);
    await press(`deliverable-edit-${TEASER.id}`);
    expect(await screen.findByDisplayValue("One minute, with music.")).toBeOnTheScreen();
    await type("deliverable-title", "A short film");
    await press("deliverable-save");
    expect(await screen.findByText("It’s saved")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "PATCH",
        path: `${DELIVERABLES}/${TEASER.id}`,
        body: { title: "A short film" },
      }),
    ]);
  });

  it("moves one on with one press", async () => {
    const api = deliveryApi(as("HL"));
    await renderWithApi(page, api.fetch);
    await press(`deliverable-delivered-${TEASER.id}`);
    await waitFor(() =>
      expect(written(api)).toEqual([
        expect.objectContaining({
          method: "POST",
          path: `${DELIVERABLES}/${TEASER.id}/moves`,
          body: { to: "delivered" },
        }),
      ]),
    );
  });

  it("sends one back only with what to put right", async () => {
    const api = deliveryApi(priyasMe(), AT_WORK, { items: [HERE] });
    await renderWithApi(page, api.fetch);
    await press(`deliverable-rejected-${HERE.id}`);
    await press("send-back-confirm");
    expect(await screen.findByText("Say what they should put right")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await type("send-back-reason", "Two are out of focus");
    await press("send-back-confirm");
    expect(await screen.findByText("It’s to be put right")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({ body: { to: "rejected", reason: "Two are out of focus" } }),
    ]);
  });

  it("takes one off the list after asking, for the Super Admin", async () => {
    const api = deliveryApi(as("SA"));
    await renderWithApi(page, api.fetch);
    await press(`deliverable-remove-${ALBUM.id}`);
    expect(await screen.findByText(/^The wedding album was never to come/)).toBeOnTheScreen();
    await press("deliverable-remove-confirm");
    await waitFor(() =>
      expect(written(api)).toEqual([
        expect.objectContaining({ method: "DELETE", path: `${DELIVERABLES}/${ALBUM.id}` }),
      ]),
    );
  });
});

describe("saying that they are done", () => {
  it("waits until everything is accepted, and says what is missing", async () => {
    await renderWithApi(page, deliveryApi(priyasMe(), AT_WORK, { items: [RIGHT, ALBUM] }).fetch);
    expect(
      await screen.findByText(
        "You can say they’re done later. One of the things they bring isn’t accepted yet.",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("finish-vendor")).toBeNull();
  });

  it("is the Project Manager's to say, after being asked", async () => {
    const api = deliveryApi(priyasMe(), AT_WORK, { items: [RIGHT] });
    await renderWithApi(page, api.fetch);
    await press("finish-vendor");
    expect(await screen.findByText("Is Monsoon Frames done?")).toBeOnTheScreen();
    await press("finish-vendor-sheet-confirm");
    expect(await screen.findByText("Monsoon Frames is finished")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({ method: "POST", path: `${VENDOR}/finish` }),
    ]);
  });

  it("is not the Vendor Coordinator's", async () => {
    await renderWithApi(page, deliveryApi(as("VC"), AT_WORK, { items: [RIGHT] }).fetch);
    await row(RIGHT.id);
    expect(screen.queryByTestId("finish-vendor")).toBeNull();
    expect(screen.queryByText(/^You can say/)).toBeNull();
  });
});

it("keeps a vendor with a signed contract on the wedding, and says why", async () => {
  await renderWithApi(page, deliveryApi(priyasMe(), UNDER_CONTRACT).fetch);
  expect(await screen.findByTestId("option-under-contract")).toHaveTextContent(
    "They have a signed contract. To take them off the wedding, end it first.",
  );
  expect(screen.queryByTestId("option-take-off")).toBeNull();
});
