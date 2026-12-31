import { pickFile } from "@ampm/ui";
import type * as UiModule from "@ampm/ui";

import type { MeResponse, VendorOptionItem } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { failure, FRAMES_ID, ok } from "../vendors/vendors.test-utils";
import { SANGEET } from "../wedding-functions/wedding-functions.test-utils";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";
import { VendorOptionScreen } from "./vendor-option-screen";
import {
  answerFixture,
  CHOSEN,
  KABIR,
  MESSAGE_ID,
  NOT_SENT,
  ON_IT,
  optionsApi,
  RHEA,
  TURNED_DOWN,
  WAITING,
  WEDDING_VENDORS,
} from "./wedding-vendors.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
jest.mock("@ampm/ui", () => ({
  ...jest.requireActual<typeof UiModule>("@ampm/ui"),
  pickFile: jest.fn(),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const pageOf = ({ id }: VendorOptionItem) => (
  <VendorOptionScreen projectId={WEDDING_ID} optionId={id} />
);
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const choose = async (testID: string, name: RegExp) => {
  await press(testID);
  await fireEvent.press(await screen.findByRole("radio", { name }));
};
const own = ({ id }: VendorOptionItem) => `${WEDDING_VENDORS}/${id}`;
const vinay = (): MeResponse => weddingsMe(["VC"], ON_IT);
/** Which of the page's buttons there are, in order. */
const buttons = () =>
  ["send", "answer", "edit", "vendor", "take-off"].filter(
    (each) => screen.queryByTestId(`option-${each}`) !== null,
  );
const asked = ({ sent }: WeddingsApi, path: string) => sent.some((each) => each.path === path);

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
  jest.mocked(pickFile).mockReset();
});

describe("one vendor of a wedding (D-330)", () => {
  it.each([1440, 390])("shows what it would do, its days and who to ring, at %i", async (width) => {
    mockWindow.width = width;
    await renderWithApi(pageOf(WAITING), optionsApi(priyasMe()).fetch);
    expect(await screen.findByRole("header", { name: "Second Shutter" })).toBeOnTheScreen();
    expect(
      screen.getByText("Ananya & Kabir. Photography. Sangeet, 13 February. Jaipur"),
    ).toBeOnTheScreen();
    expect(screen.getByText("Two photographers for every function.")).toBeOnTheScreen();
    const days = within(screen.getByTestId("option-days-panel"));
    expect(days.getByText("13 February 2027")).toBeOnTheScreen();
    // It warns, and stops nothing (AC-08.3).
    expect(days.getByText(/They said they’re booked.*all the same\.$/)).toBeOnTheScreen();
    expect(await screen.findByLabelText("Call Booking desk")).toBeOnTheScreen();
    const notes = within(screen.getByTestId("option-team-notes"));
    expect(notes.getByText("Notes for this wedding. Only the team sees this")).toBeOnTheScreen();
    expect(notes.getByText("Ask for the album price.")).toBeOnTheScreen();
    expect(await screen.findByText("Came late once.")).toBeOnTheScreen();
  });

  it("shows what the family said, in their words", async () => {
    await renderWithApi(pageOf(CHOSEN), optionsApi(priyasMe()).fetch);
    const said = within(await screen.findByTestId("option-answer-panel"));
    expect(said.getByText("Rhea Sharma")).toBeOnTheScreen();
    expect(said.getByText("Chose them, 5 November")).toBeOnTheScreen();
    expect(said.getByText("“We love their light”")).toBeOnTheScreen();
    expect(said.queryByText("Open their message")).toBeNull();
    await press("option-vendor");
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/vendors/[vendorId]",
      params: { vendorId: FRAMES_ID },
    });
  });

  it("reads the same whether it is somebody else's or doesn't exist", async () => {
    await renderWithApi(pageOf(WAITING), optionsApi(priyasMe(), [CHOSEN]).fetch);
    expect(await screen.findByText("This vendor isn’t here")).toBeOnTheScreen();
  });

  it("says so and tries again when it did not load", async () => {
    const routes = { [WEDDING_VENDORS]: () => failure("internal", 500) };
    await renderWithApi(pageOf(WAITING), optionsApi(priyasMe(), [], { routes }).fetch);
    expect(await screen.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
  });
});

describe("who may do what", () => {
  it.each([
    ["the Project Manager, not sent", priyasMe, NOT_SENT, ["send", "edit", "vendor", "take-off"]],
    ["the Vendor Coordinator, sent", vinay, WAITING, ["answer", "edit", "vendor", "take-off"]],
    // Taking a chosen one off is the Project Manager's and the Super Admin's.
    ["the Project Manager, chosen", priyasMe, CHOSEN, ["edit", "vendor", "take-off"]],
    ["anyone, turned down", priyasMe, TURNED_DOWN, ["edit", "vendor"]],
    ["the Creative Director", () => weddingsMe(["CD"], ON_IT), WAITING, ["vendor"]],
  ])("%s", async (_who, me, option, expected) => {
    const api = optionsApi(me());
    await renderWithApi(pageOf(option), api.fetch);
    await screen.findByRole("header", { name: option.vendor.name });
    await waitFor(() => expect(buttons()).toEqual(expected));
  });

  it("never asks for who to ring or what the team thinks for someone who may not read it", async () => {
    const api = optionsApi(weddingsMe(["CD"], ON_IT));
    await renderWithApi(pageOf(WAITING), api.fetch);
    await screen.findByRole("header", { name: "Second Shutter" });
    expect(asked(api, `${own(WAITING)}/contact`)).toBe(false);
    expect(asked(api, `${own(WAITING)}/notes`)).toBe(false);
  });

  it("offers the Vendor Coordinator every answer but a yes", async () => {
    await renderWithApi(pageOf(WAITING), optionsApi(vinay()).fetch);
    await press("option-answer");
    await press("vendor-answer-said");
    expect(await screen.findByRole("radio", { name: /They’re interested/ })).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: /Not this one/ })).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: /They choose it/ })).toBeNull();
  });
});

describe("changing it", () => {
  it("sends only what changed", async () => {
    const api = optionsApi(priyasMe());
    await renderWithApi(pageOf(NOT_SENT), api.fetch);
    await press("option-edit");
    await choose("option-function", /Sangeet/);
    await type("option-notes", " Ask about the menu ");
    await press("option-submit");
    expect(await screen.findByText("Copper Pot is saved")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([{ method: "PATCH", path: own(NOT_SENT) }]);
    expect(written(api)[0]?.body).toEqual({
      functionId: SANGEET.id,
      internalNotes: "Ask about the menu",
    });
  });

  it("keeps what the family reads, once they have it", async () => {
    const api = optionsApi(priyasMe());
    await renderWithApi(pageOf(WAITING), api.fetch);
    await press("option-edit");
    expect(await screen.findByTestId("option-scope")).toBeOnTheScreen();
    expect(screen.queryByTestId("option-function")).toBeNull();
    await type("option-scope", " ");
    await press("option-submit");
    expect(await screen.findByText(/so it can’t be empty$/)).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
  });

  it("asks first for what one would do, when nobody has written it", async () => {
    const wordless = { ...NOT_SENT, scopeText: null };
    await renderWithApi(pageOf(wordless), optionsApi(priyasMe(), [wordless]).fetch);
    await fireEvent.press(await screen.findByRole("button", { name: "Write what they would do" }));
    expect(await screen.findByTestId("option-scope")).toBeOnTheScreen();
    expect(screen.queryByTestId("option-send")).toBeNull();
  });

  it("takes one off with a reason, which it can't do without", async () => {
    const api = optionsApi(priyasMe());
    await renderWithApi(pageOf(WAITING), api.fetch);
    await press("option-take-off");
    const sheet = within(await screen.findByTestId("take-off"));
    await fireEvent.press(sheet.getByRole("button", { name: "Take them off" }));
    expect(await screen.findByText("Say why")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await type("take-off-reason", "They asked for too much");
    await fireEvent.press(sheet.getByRole("button", { name: "Take them off" }));
    expect(await screen.findByText("Second Shutter is off the wedding")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { path: `${own(WAITING)}/cancel`, body: { reason: "They asked for too much" } },
    ]);
  });
});

describe("writing down what the family said (AC-08.4)", () => {
  it("records a yes given on a call, with whose it is and how it came", async () => {
    const api = optionsApi(priyasMe());
    await renderWithApi(pageOf(WAITING), api.fetch);
    await press("option-answer");
    await press("vendor-answer-submit");
    expect(await screen.findByText("Choose who told you")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);

    await choose("vendor-answer-said", /They choose it/);
    await choose("vendor-answer-who", /Kabir/);
    await type("vendor-answer-note", " On a call at noon ");
    await fireEvent.press(await screen.findByRole("button", { name: "Record Kabir’s yes" }));
    expect(await screen.findByText("Kabir’s yes is written down")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      {
        path: `${own(WAITING)}/decision`,
        body: { decision: "selected", decidedBy: KABIR.id, comment: "On a call at noon" },
      },
    ]);
  });

  it("shows the answer at once, without waiting for the vendors to be read again", async () => {
    const answered = { ...WAITING, status: "selected", answer: answerFixture() };
    const path = `${own(WAITING)}/decision`;
    const api = optionsApi(priyasMe(), [WAITING], { routes: { [path]: () => ok(answered) } });
    let isAnswered = false;
    // Everything asked after the answer stays on its way, as on a slow line.
    const slow: typeof fetch = (input, init) => {
      if (isAnswered) return new Promise(() => undefined);
      isAnswered = String(input).endsWith(path);
      return api.fetch(input, init);
    };
    await renderWithApi(pageOf(WAITING), slow);
    await press("option-answer");
    await choose("vendor-answer-said", /They choose it/);
    await choose("vendor-answer-who", /Kabir/);
    await type("vendor-answer-note", "On a call");
    await press("vendor-answer-submit");
    expect(await screen.findByText("Kabir’s yes is written down")).toBeOnTheScreen();
    expect(screen.getByText(/We love their light/)).toBeOnTheScreen();
  });

  it("keeps their message first, then names it, and doesn't send it twice", async () => {
    jest.mocked(pickFile).mockResolvedValue({
      file: new Blob(["%PDF-1.4"]),
      mimeType: "application/pdf",
      sizeBytes: 2_400_000,
      name: "letter.pdf",
    });
    const answers = [failure("conflict", 409, "Look again"), ok(WAITING)];
    const at = own(WAITING);
    const api = optionsApi(vinay(), [WAITING], {
      approvers: [RHEA],
      routes: { [`${at}/decision`]: () => answers.shift() ?? failure("internal", 500) },
    });
    await renderWithApi(pageOf(WAITING), api.fetch);
    await press("option-answer");
    expect(await screen.findByText("Rhea Sharma approves for the family.")).toBeOnTheScreen();
    await choose("vendor-answer-said", /Not this one/);
    await press("answer-file");
    expect(await screen.findByText(/^letter\.pdf/)).toBeOnTheScreen();
    await press("vendor-answer-submit");
    expect(await screen.findByText("Look again")).toBeOnTheScreen();
    await press("vendor-answer-submit");
    expect(await screen.findByText("Rhea’s no is written down")).toBeOnTheScreen();
    expect(written(api).map(({ path }) => path)).toEqual([
      `${at}/evidence`,
      `${at}/decision`,
      `${at}/decision`,
    ]);
    expect(written(api)[2]?.body).toMatchObject({ evidenceDocumentId: MESSAGE_ID });
  });

  it("opens the message that shows an answer AMPM wrote down", async () => {
    const answer = answerFixture({
      comment: null,
      recordedBy: { id: KABIR.id, name: "Priya Manager" },
      evidenceDocumentId: MESSAGE_ID,
    });
    const recorded = { ...CHOSEN, answer };
    await renderWithApi(pageOf(recorded), optionsApi(priyasMe(), [recorded]).fetch);
    const said = within(await screen.findByTestId("option-answer-panel"));
    expect(
      said.getByText("Chose them, 5 November. Written down by Priya Manager"),
    ).toBeOnTheScreen();
    expect(said.getByText("Open their message")).toBeOnTheScreen();
  });
});
