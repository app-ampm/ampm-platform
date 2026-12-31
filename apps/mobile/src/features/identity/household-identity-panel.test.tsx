import { pickFile } from "@ampm/ui";
import type { HouseholdIdentity, IdentityDocument, MeResponse } from "@ampm/core";
import { preventScreenCaptureAsync } from "expo-screen-capture";
import { Linking } from "react-native";

import { setToday } from "../../test/clock";
import type { Route } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { renderPages } from "../../test/router";
import {
  failure,
  guestsApi,
  guestsMe,
  householdFixture,
  KAPOOR,
  KAPOOR_ID,
  MEERA_ID,
  ok,
  ROHAN_ID,
  TODAY,
  WEDDING,
  WEDDING_ID,
  written,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import { HouseholdScreen } from "../guests/household-screen";

jest.mock("@ampm/ui", () => ({ ...jest.requireActual("@ampm/ui"), pickFile: jest.fn() }));

const PAPER_ID = "018f0000-0000-7000-8000-0000001a0051";
const AT = `${KAPOOR}/identity-documents`;
const PAPER = `${WEDDING}/identity-documents/${PAPER_ID}`;
const LINK = "https://files.example.com/one";

const passport = (overrides: Partial<IdentityDocument> = {}): IdentityDocument => ({
  ...{ id: PAPER_ID, guestId: MEERA_ID, kind: "passport", otherName: null },
  ...{ sentBy: "guest", sentAt: "2026-11-01T06:30:00.000Z", way: "granted", asksWhy: false },
  ...overrides,
});
const held = (overrides: Partial<HouseholdIdentity> = {}): HouseholdIdentity => ({
  ...{ isAsked: true, canAdd: true, items: [passport()] },
  ...overrides,
});

/** Somebody of the RSVP team whom the Super Admin let open them on this wedding. */
const given = (): MeResponse =>
  guestsMe(["RG"], {
    memberships: [
      {
        ...{ projectId: WEDDING_ID, projectRole: "staff", clientSide: null },
        ...{ canViewFinance: false, canApprove: false, canReadIdentity: true },
      },
    ],
  });

const open = async (me: MeResponse, routes: Readonly<Record<string, Route>> = {}) => {
  const api = guestsApi(me, { [AT]: () => ok(held()), ...routes });
  await renderPages(
    {
      "guests/index": () => null,
      "guests/[projectId]/[householdId]/index": () => (
        <HouseholdScreen projectId={WEDDING_ID} householdId={KAPOOR_ID} />
      ),
    },
    { initialUrl: `/guests/${WEDDING_ID}/${KAPOOR_ID}`, fetchImpl: api.fetch },
  );
  return api;
};
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const asked = (api: WeddingsApi): boolean => api.sent.some(({ path }) => path === AT);

const opened = (overrides: object = {}) =>
  ok({
    ...{ reference: "A123", issuingCountry: "India", expiresOn: "2030-04-02", isPicture: true },
    link: { url: LINK, expiresAt: "2026-11-01T06:35:00.000Z" },
    ...overrides,
  });

beforeEach(() => {
  setToday(TODAY);
  jest.mocked(pickFile).mockReset();
});

describe("whose identity documents AMPM holds (TW-51)", () => {
  it("says who sent one and who has not, and nothing of what is in it", async () => {
    await open(given());
    expect(
      await screen.findByLabelText(/^Meera Kapoor: Passport, Sent by them on/),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("Rohan Kapoor: None yet")).toBeOnTheScreen();
    expect(screen.queryByText(/A123/)).toBeNull();
  });

  it("is not asked for, nor drawn, for whoever may not open them", async () => {
    const api = await open(guestsMe(["PM"]));
    await screen.findByTestId("household-people");
    await screen.findByTestId("household-notes");
    expect(screen.queryByTestId("household-identity")).toBeNull();
    expect(asked(api)).toBe(false);
  });

  it("is not there where the wedding asks for none", async () => {
    const api = await open(given(), { [AT]: () => ok(held({ isAsked: false, items: [] })) });
    await waitFor(() => expect(asked(api)).toBe(true));
    await screen.findByTestId("household-contact");
    expect(screen.queryByTestId("household-identity")).toBeNull();
  });

  it("tells Hospitality when they can open one, and never that one is missing", async () => {
    const me = guestsMe(["HL"], { memberships: given().memberships });
    await open(me, { [AT]: () => ok(held({ canAdd: false, items: [] })) });
    expect(await screen.findByTestId("identity-none")).toHaveTextContent(
      /day before a guest checks in/,
    );
    const panel = within(screen.getByTestId("household-identity"));
    expect(panel.queryByText("None yet")).toBeNull();
    expect(screen.queryByTestId("identity-add")).toBeNull();
  });
});

describe("opening one", () => {
  it("says it is written down, then shows it until the sheet is closed", async () => {
    const api = await open(given(), { [`${PAPER}/open`]: () => opened() });
    await press(`identity-${PAPER_ID}-open`);
    expect(await screen.findByText(/tell every Super Admin/)).toBeOnTheScreen();
    expect(screen.queryByTestId("identity-reason")).toBeNull();
    await press("identity-open");
    expect(await screen.findByText("Ends in A123")).toBeOnTheScreen();
    expect(screen.getByText("India")).toBeOnTheScreen();
    expect(screen.getByText("2 April 2030")).toBeOnTheScreen();
    expect(screen.getByLabelText("Meera Kapoor: Passport")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { method: "POST", path: `${PAPER}/open`, body: { reason: null } },
    ]);
  });

  it("asks the Super Admin why, before anything is sent", async () => {
    const api = await open(guestsMe(["SA"]), {
      [AT]: () => ok(held({ canAdd: false, items: [passport({ way: "break_glass" })] })),
      [`${PAPER}/open`]: () => opened(),
    });
    await press(`identity-${PAPER_ID}-open`);
    await press("identity-open");
    expect(await screen.findByText("Say why you need to open it")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await type("identity-reason", " The hotel asked for a clearer copy ");
    await press("identity-open");
    expect(await screen.findByText("Ends in A123")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { body: { reason: "The hotel asked for a clearer copy" } },
    ]);
  });

  it("asks whoever arranged the check-in themselves why, too", async () => {
    const paper = passport({ way: "check_in", asksWhy: true });
    const api = await open(guestsMe(["HL"], { memberships: given().memberships }), {
      [AT]: () => ok(held({ canAdd: false, items: [paper] })),
      [`${PAPER}/open`]: () => opened(),
    });
    await press(`identity-${PAPER_ID}-open`);
    await type("identity-reason", "The desk asked for it");
    jest.mocked(preventScreenCaptureAsync).mockClear();
    await press("identity-open");
    expect(await screen.findByText("Ends in A123")).toBeOnTheScreen();
    expect(preventScreenCaptureAsync).toHaveBeenCalledTimes(1);
    expect(written(api)).toMatchObject([{ body: { reason: "The desk asked for it" } }]);
  });

  it("opens a PDF once, in a tab of its own", async () => {
    const visit = jest.spyOn(Linking, "openURL").mockResolvedValue();
    await open(given(), { [`${PAPER}/open`]: () => opened({ isPicture: false }) });
    await press(`identity-${PAPER_ID}-open`);
    await press("identity-open");
    await press("identity-pages");
    expect(visit).toHaveBeenCalledWith(LINK);
    expect(await screen.findByText(/^It opens once/)).toBeOnTheScreen();
    expect(screen.queryByTestId("identity-pages")).toBeNull();
    visit.mockRestore();
  });

  it("says so when they can no longer open it", async () => {
    await open(given(), { [`${PAPER}/open`]: () => failure("not_found", 404) });
    await press(`identity-${PAPER_ID}-open`);
    await press("identity-open");
    expect(await screen.findByText("You can’t open this one any more")).toBeOnTheScreen();
  });
});

describe("adding one that a guest handed over", () => {
  const FILE = {
    file: new Blob(["bytes"]),
    ...{ mimeType: "image/jpeg", sizeBytes: 5, name: "passport.jpg" },
  };
  const START = `${WEDDING}/guests/${ROHAN_ID}/identity-documents`;
  const started = { [START]: () => ok({ id: PAPER_ID }) };

  const fill = async () => {
    await press("identity-add");
    await press("identity-guest");
    await fireEvent.press(await screen.findByRole("radio", { name: "Rohan Kapoor" }));
    await fireEvent.press(await screen.findByText("Voter ID"));
    await type("identity-reference", "x9k2");
    await press("identity-file-choose");
    expect(await screen.findByText(/^passport\.jpg/)).toBeOnTheScreen();
    await press("identity-consent");
  };

  it("names everything that is missing, and sends nothing", async () => {
    const api = await open(given());
    await press("identity-add");
    await press("identity-save");
    for (const words of [
      "Choose whose it is",
      "Choose what kind of document it is",
      "Give only the last four letters or numbers, never the whole number",
      "Choose a picture or a PDF of it",
      "We may only keep it if they agree",
    ]) {
      expect(await screen.findByText(words)).toBeOnTheScreen();
    }
    expect(written(api)).toEqual([]);
  });

  it("sends what it is, then its picture", async () => {
    jest.mocked(pickFile).mockResolvedValue(FILE);
    const api = await open(given(), {
      ...started,
      [`${PAPER}/file`]: () => ok({ id: PAPER_ID }),
    });
    await fill();
    await press("identity-save");
    expect(await screen.findByText("We have Rohan Kapoor’s document")).toBeOnTheScreen();
    const sent = api.sent.filter(({ method }) => method === "POST");
    expect(sent.map(({ path }) => path)).toEqual([START, `${PAPER}/file`]);
    expect(sent[0]?.body).toEqual({
      ...{ kind: "voter_id", otherName: null, reference: "X9K2" },
      ...{ issuingCountry: null, expiresOn: null, hasConsent: true },
    });
  });

  it("reads a refusal of the file under it, and stays open", async () => {
    jest.mocked(pickFile).mockResolvedValue(FILE);
    const refusal = "We could not read this file. Try another one.";
    await open(given(), {
      ...started,
      [`${PAPER}/file`]: () => failure("unsupported_media_type", 415, refusal),
    });
    await fill();
    await press("identity-save");
    expect(await screen.findByTestId("identity-file-error")).toHaveTextContent(refusal);
    expect(screen.getByTestId("identity-save")).toBeOnTheScreen();
  });

  it("asks a household of one for no name", async () => {
    const [rohan] = householdFixture().guests;
    if (!rohan) throw new Error("no guest");
    await open(given(), { [KAPOOR]: () => ok(householdFixture({ guests: [rohan] })) });
    await press("identity-add");
    await screen.findByTestId("identity-save");
    expect(screen.queryByTestId("identity-guest")).toBeNull();
  });
});
