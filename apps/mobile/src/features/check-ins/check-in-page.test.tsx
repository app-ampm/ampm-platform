import type { MeResponse } from "@ampm/core";

import { failure } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { dayMe } from "../wedding-readiness/readiness.test-utils";
import { renderWithApi, weddingFixture, written } from "../weddings/weddings.test-utils";
import { CheckInPage } from "./check-in-page";
import {
  CHECK_IN_LIST,
  CHECK_INS,
  doorApi,
  doorMe,
  doorOf,
  KAPOORS_ID,
  LATA,
  KAPOORS,
  MEERA,
  RAOS,
  RAOS_ID,
  ROHAN,
  ROHAN_IN,
  SAVITRI,
} from "./check-ins.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

const SANGEET = `${CHECK_INS}/${doorOf().function.id}`;
const YES = [{ functionId: doorOf().function.id, status: "attending" as const }];
const bothIn = doorOf({ inside: [ROHAN_IN, { ...ROHAN_IN, guestId: MEERA }] });

async function open(
  given: Parameters<typeof doorApi>[1] = {},
  me: MeResponse = doorMe("HL"),
  status: "live" | "closed" = "live",
) {
  const api = doorApi(me, given);
  await renderWithApi(<CheckInPage wedding={weddingFixture({ status })} />, api.fetch);
  return api;
}
const kapoors = async () => within(await screen.findByTestId(`home-${KAPOORS_ID}`));
const search = async (words: string) =>
  fireEvent.changeText(await screen.findByTestId("check-in-search"), words);

/** 18:50 in India on the Sangeet's day. */
beforeEach(() => setToday("2027-02-13T13:20:00.000Z"));

describe("checking guests in at a function (TW-50, D-422)", () => {
  it("opens on tonight’s, with how many are in and who is still to come", async () => {
    await open({ door: doorOf({ inside: [ROHAN_IN] }) });
    expect(await screen.findByText(/, Sangeet, 13 February 2027, 19:30$/)).toBeOnTheScreen();
    expect(screen.getByText("of 2 is in")).toBeOnTheScreen();
    expect(screen.getByText("Still to come, 1")).toBeOnTheScreen();
    const home = await kapoors();
    expect(home.getByText("In, 19:12")).toBeOnTheScreen();
    expect(home.getByText("Said they can’t come")).toBeOnTheScreen();
    expect(screen.queryByTestId(`home-${RAOS_ID}`)).toBeNull();
  });

  it("lets a household in with one press, without whoever said no", async () => {
    const api = await open({ after: bothIn });
    const all = await screen.findByRole("button", { name: "Kapoor family: Check in both" });
    await fireEvent.press(all);
    await waitFor(() =>
      expect(written(api)).toMatchObject([
        { path: SANGEET, method: "PUT", body: { guestIds: [ROHAN, MEERA], isIn: true } },
      ]),
    );
    expect((await screen.findAllByText("Two of them are in")).length).toBeGreaterThan(0);
    expect(await screen.findByText("of 2 are in")).toBeOnTheScreen();
    expect(screen.getByText("Nobody is left to come")).toBeOnTheScreen();
  });

  it("finds anybody of the wedding by name, and lets them in though nobody asked them", async () => {
    const api = await open();
    await search("lata");
    const home = within(await screen.findByTestId(`home-${RAOS_ID}`));
    expect(home.getByText("Not invited to this one")).toBeOnTheScreen();
    expect(screen.queryByTestId(`home-${KAPOORS_ID}`)).toBeNull();
    await fireEvent.press(home.getByRole("button", { name: "Check in Látá Rao" }));
    await waitFor(() =>
      expect(written(api)).toMatchObject([{ body: { guestIds: [LATA], isIn: true } }]),
    );
    await search("nobody");
    expect(await screen.findByText("Nobody like that is on the list")).toBeOnTheScreen();
  });

  it("opens a household of many to let one of them in, and has who came last under the list", async () => {
    const raos = { ...RAOS, guests: RAOS.guests.map((guest) => ({ ...guest, replies: YES })) };
    const door = doorOf({ expected: [ROHAN, MEERA, LATA], inside: [ROHAN_IN] });
    const api = await open({ door, homes: [KAPOORS, raos] });
    const home = await kapoors();
    expect(home.getByRole("button", { name: "Kapoor family: Check in Meera" })).toBeOnTheScreen();
    expect(home.queryByTestId(`check-in-${SAVITRI}`)).toBeNull();
    await fireEvent.press(home.getByTestId(`home-row-${KAPOORS_ID}-open`));
    await fireEvent.press((await kapoors()).getByTestId(`check-in-${SAVITRI}`));
    await waitFor(() =>
      expect(written(api)).toMatchObject([{ body: { guestIds: [SAVITRI], isIn: true } }]),
    );
    const came = within(screen.getByTestId("just-came-in"));
    await fireEvent.press(came.getByRole("button", { name: /^Rohan Kapoor. In, 19:12/ }));
    expect(await screen.findByText("Is Rohan Kapoor not in after all?")).toBeOnTheScreen();
  });

  it("asks before it takes one back", async () => {
    const api = await open({ door: bothIn, after: doorOf({ inside: [ROHAN_IN] }) });
    await fireEvent.press(await screen.findByTestId("check-in-list-in"));
    await fireEvent.press((await kapoors()).getByTestId(`in-${MEERA}`));
    expect(await screen.findByText("Is Meera Kapoor not in after all?")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await fireEvent.press(screen.getByTestId("check-in-back-confirm"));
    await waitFor(() =>
      expect(written(api)).toMatchObject([{ body: { guestIds: [MEERA], isIn: false } }]),
    );
    expect((await kapoors()).getByTestId(`check-in-${MEERA}`)).toBeOnTheScreen();
  });

  it("only shows them before the function’s own day", async () => {
    setToday("2027-02-06T06:30:00.000Z");
    await open();
    await fireEvent.press(await screen.findByText("Sangeet"));
    expect(
      await screen.findByText("Guests are checked in from the day itself on, 13 February 2027"),
    ).toBeOnTheScreen();
    expect((await kapoors()).queryByRole("button")).toBeNull();
  });

  it("only shows them once the wedding is closed", async () => {
    await open({ door: bothIn }, doorMe("PM"), "closed");
    await fireEvent.press(await screen.findByTestId("check-in-list-in"));
    const home = await kapoors();
    expect(home.getAllByText("In, 19:12")).toHaveLength(2);
    expect(home.queryByTestId(`check-in-${SAVITRI}`)).toBeNull();
  });

  it("says that it couldn’t be read, and tries again", async () => {
    let isAway = true;
    const homes = () => (isAway ? failure("internal_error", 500) : undefined);
    const api = doorApi(doorMe("PM"));
    const fetch: typeof api.fetch = async (input, init) =>
      (String(input).includes(CHECK_IN_LIST) ? homes() : undefined) ?? api.fetch(input, init);
    await renderWithApi(<CheckInPage wedding={weddingFixture({ status: "live" })} />, fetch);
    const again = await screen.findByRole("button", { name: /try again/i });
    isAway = false;
    await fireEvent.press(again);
    expect(await screen.findByTestId("check-in")).toBeOnTheScreen();
  });

  it("is nobody’s without the right, or while the guests are switched off", async () => {
    for (const me of [doorMe("VC"), dayMe("PM")]) {
      await renderWithApi(
        <CheckInPage wedding={weddingFixture({ status: "live" })} />,
        doorApi(me).fetch,
      );
      expect(await screen.findByText(/isn’t part of your role/)).toBeOnTheScreen();
      await screen.unmount();
    }
  });

  it("changes to another function, whose guests are others", async () => {
    await open();
    await fireEvent.press(await screen.findByText("Haldi"));
    expect(await screen.findByText("Nobody has said yes yet")).toBeOnTheScreen();
    expect(screen.getByText("Nobody is left to come")).toBeOnTheScreen();
  });
});
