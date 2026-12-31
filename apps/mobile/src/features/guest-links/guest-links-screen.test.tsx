import type { GuestLink } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { CALL_ROUTES } from "../guest-calls/guest-calls.test-utils";
import { LINK_ID, LINK_URL, linkFixture, LINKS } from "../guest-help/guest-help.test-utils";
import {
  AT_HAND,
  AT_HAND_ID,
  FAILED,
  FAILED_ID,
  MESSAGES,
  onIt,
  page,
  sendingApi,
} from "../guest-messages/guest-messages.test-utils";
import {
  failure,
  GUEST_SETTINGS,
  guestsMe,
  ok,
  OTHER_WEDDING_ID,
  renderWithApi,
  TODAY,
  TWO_WEDDINGS,
  WEDDING,
  WEDDING_ID,
  weddingSummaryFixture,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import { GuestLinksScreen } from "./guest-links-screen";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

const BRIDES = linkFixture({
  id: "018f0000-0000-7000-8000-0000001d0001",
  scope: "side",
  side: "bride",
  household: null,
  timesOpened: 12,
  lastOpenedAt: "2026-11-05T06:30:00.000Z",
});
const EXPIRED = linkFixture({
  id: "018f0000-0000-7000-8000-0000001d0002",
  scope: "side",
  side: "groom",
  household: null,
  state: "expired",
  lastDay: "2026-11-01",
  opensUntil: "2026-11-01",
});
const EVERY_LINK = [BRIDES, EXPIRED, linkFixture()];

/** The API for one wedding's links, which answers with those of the kind and the state it is asked for. */
function linksApi(
  me = onIt("RG"),
  routes: Parameters<typeof sendingApi>[1] = {},
  links: readonly GuestLink[] = EVERY_LINK,
): WeddingsApi {
  const ones = links.flatMap((link) =>
    ["", "/stop", "/replace"].map((how) => [`${LINKS}/${link.id}${how}`, () => ok(link)] as const),
  );
  const { sent, fetch } = sendingApi(me, {
    "/projects-admin/weddings": () => page([weddingSummaryFixture()]),
    [MESSAGES]: () => page([AT_HAND]),
    [LINKS]: () => ok(BRIDES),
    ...Object.fromEntries(ones),
    ...routes,
  });
  return {
    sent,
    fetch: (input, init) => {
      // Answered here for a list, and asked below all the same, so that `sent` knows of it.
      const answer = fetch(input, init);
      const { pathname, searchParams } = new URL(String(input), "https://api.example");
      const isList = pathname.endsWith("/guest-links") && (init?.method ?? "GET") === "GET";
      if (!isList || routes[LINKS]) return answer;
      const isOne = ({ household, state }: GuestLink) =>
        state === searchParams.get("state") &&
        (household === null) === (searchParams.get("kind") === "shared");
      return Promise.resolve(page(links.filter(isOne)));
    },
  };
}

const open = async (
  api: WeddingsApi,
  props: { weddingId?: string; show?: string } = { show: "shared" },
) => {
  await renderWithApi(<GuestLinksScreen {...props} />, api.fetch);
  return api;
};
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const wrote = ({ sent }: WeddingsApi) =>
  sent
    .filter(({ method }) => method !== "GET")
    .map(({ method, path, body }) => [method, path, body]);

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

describe("the links guests answer from (TW-54, D-373)", () => {
  it("has one for each side and one for everybody, and makes what is missing", async () => {
    const api = await open(linksApi());
    const opens = "Bride’s side. Opened 12 times, last on 5 November. Works until 13 February";
    expect(await screen.findByRole("button", { name: opens })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Groom’s side/ })).toHaveTextContent(
      /Ran out 1 November/,
    );
    expect(within(screen.getByTestId("shared-links")).getByText("No link yet")).toBeOnTheScreen();
    await press("shared-make-wedding");
    expect(await screen.findByText("The link is ready")).toBeOnTheScreen();
    expect(wrote(api)).toEqual([["POST", LINKS, { scope: "wedding" }]]);
  });

  it("says that guests have nobody to ring, before a link is made for them", async () => {
    const settings = { ...GUEST_SETTINGS, rsvpPhone: null };
    await open(linksApi(onIt("RG"), { [`${WEDDING}/guest-settings`]: () => ok(settings) }));
    expect(await screen.findByTestId("phone-needed")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Write the phone"));
    expect(await screen.findByTestId("asking-phone")).toBeOnTheScreen();
  });

  it("shows a link to copy, and stops it once it is said twice", async () => {
    const api = await open(linksApi());
    await press("shared-bride");
    const sheet = within(screen.getByTestId("link-sheet"));
    expect(sheet.getByText(LINK_URL)).toBeOnTheScreen();
    expect(sheet.getByText(/it may go to many/)).toBeOnTheScreen();
    await press("link-stop");
    expect(sheet.getByText("Stop this link?")).toBeOnTheScreen();
    expect(wrote(api)).toEqual([]);
    await press("link-confirm");
    expect(await screen.findByText("The link is stopped")).toBeOnTheScreen();
    expect(wrote(api)).toEqual([["POST", `${LINKS}/${BRIDES.id}/stop`, {}]]);
  });

  it("goes back from the question without doing anything", async () => {
    const api = await open(linksApi());
    await press("shared-bride");
    await press("link-replace");
    await press("link-keep");
    expect(screen.getByTestId("link-replace")).toBeOnTheScreen();
    expect(wrote(api)).toEqual([]);
  });

  it("gives one that ran out the wedding's own last day again", async () => {
    const api = await open(linksApi());
    await press("shared-groom");
    expect(screen.queryByTestId("link-copy")).toBeNull();
    expect(screen.getByTestId("link-last-day-save")).toBeDisabled();
    await press("link-replace");
    await press("link-confirm");
    await waitFor(() =>
      expect(wrote(api)).toEqual([["POST", `${LINKS}/${EXPIRED.id}/replace`, {}]]),
    );
  });

  it("asks at once whether a link that ran out gets another", async () => {
    const api = await open(linksApi());
    await press(`link-new-${EXPIRED.id}`);
    expect(
      within(screen.getByTestId("link-sheet")).getByText("Make a new link?"),
    ).toBeOnTheScreen();
    expect(wrote(api)).toEqual([]);
    await press("link-confirm");
    await waitFor(() =>
      expect(wrote(api)).toEqual([["POST", `${LINKS}/${EXPIRED.id}/replace`, {}]]),
    );
  });

  it("says beside the households' links what came of them, and leads to the calls", async () => {
    await open(linksApi(onIt("RG"), CALL_ROUTES), { show: "homes" });
    const sent = within(await screen.findByTestId("links-sent"));
    expect(sent.getByText("342 sent")).toBeOnTheScreen();
    expect(sent.getByLabelText("Never opened: 46")).toBeOnTheScreen();
    expect(within(screen.getByTestId("links-to-call")).getByText(/2 homes are/)).toBeOnTheScreen();
    await press("links-see-calls");
    expect(await screen.findByText("2 homes to call")).toBeOnTheScreen();
  });

  it("lists the households' own, those that open first", async () => {
    await open(linksApi());
    await press("links-homes");
    await press(`link-${LINK_ID}`);
    const sheet = within(screen.getByTestId("link-sheet"));
    expect(sheet.getByText("Kapoor")).toBeOnTheScreen();
    expect(sheet.getByText(/send it to them alone/)).toBeOnTheScreen();
    await press("link-stop");
    await press("link-keep");
    await press("home-links-stopped");
    expect(await screen.findByText("Nobody has stopped a link.")).toBeOnTheScreen();
  });

  it("opens on the messages its address asks for", async () => {
    const failed = { [MESSAGES]: () => page([FAILED]) };
    const api = await open(linksApi(onIt("RG"), failed), { weddingId: WEDDING_ID, show: "failed" });
    expect(await screen.findByTestId(`message-${FAILED_ID}`)).toHaveTextContent(/came back/);
    const asked = api.sent.filter(({ path }) => path === MESSAGES);
    expect(asked.map(({ query }) => query.get("status"))).toEqual(["failed"]);
    await press("links-by-hand");
    await waitFor(() =>
      expect(
        api.sent
          .filter(({ path }) => path === MESSAGES)
          .at(-1)
          ?.query.get("status"),
      ).toBe("by_hand"),
    );
  });

  it("opens a message to send by hand where it stands", async () => {
    await open(linksApi(), { show: "by-hand" });
    await press(`message-${AT_HAND_ID}`);
    expect(await screen.findByTestId("hand-open")).toBeOnTheScreen();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("asks which wedding when there are several", async () => {
    const api = await open(linksApi(onIt("RG"), TWO_WEDDINGS), { weddingId: OTHER_WEDDING_ID });
    await waitFor(() =>
      expect(api.sent.some(({ path }) => path.includes(OTHER_WEDDING_ID))).toBe(true),
    );
  });

  it("can be tried again when the links could not be read", async () => {
    await open(linksApi(onIt("RG"), { [LINKS]: () => failure("internal", 500) }));
    expect(await screen.findByRole("button", { name: /Try again/ })).toBeOnTheScreen();
  });

  it("is not Hospitality's, nor anybody's while the guest list is off", async () => {
    const api = await open(linksApi(guestsMe(["HL"])));
    expect(await screen.findByTestId("links-not-theirs")).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path === LINKS)).toBe(false);
  });
});
