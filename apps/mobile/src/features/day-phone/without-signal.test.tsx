import { onlineManager } from "@tanstack/react-query";

import { IncidentsPage } from "@/features/incidents/incidents-page";
import {
  incidentFixture,
  incidentsApi,
  incidentsFixture,
  KABIR,
  NOW,
} from "@/features/incidents/incidents.test-utils";
import { dayMe } from "@/features/wedding-readiness/readiness.test-utils";
import {
  renderWithApi,
  weddingFixture,
  weddingSummaryFixture,
  written,
} from "@/features/weddings/weddings.test-utils";
import { DayKeeper } from "@/lib/day-store/day-keeper";
import { testFile } from "@/lib/day-store/day-store.test-utils";

import { failure, ok, type FetchFn, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { act, fireEvent, screen, waitFor } from "../../test/render";

/* A wedding's day on a phone in a hall without a signal (AC-33.2, AC-33.3, D-413): the page, the phone's own list and the
   one request that takes it to AMPM, together. */

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

const ME = dayMe("PM");
const CHANGES = "/day-phone/changes";
const NAMED = {
  closesAfterHours: 72,
  signInEndsAt: null,
  weddings: [{ wedding: weddingSummaryFixture(), from: "2027-02-05", until: "2027-02-16" }],
};
const LIGHTS = incidentFixture({
  title: "The lights went out",
  holder: { userId: KABIR.id, name: KABIR.name, phone: null },
});

let made = 0;
const random = () => `00000000-0000-4000-8000-${String((made += 1)).padStart(12, "0")}`;

interface Taken {
  readonly id: string;
  readonly kind: string;
}

/** A phone that keeps the wedding, and AMPM behind a signal that comes and goes. */
async function phone(outcome: "applied" | "clashed" = "applied") {
  let isThere = true;
  let isOver = false;
  const taken: Taken[] = [];
  const take: Route = (init) => {
    const { changes } = JSON.parse(String(init?.body)) as { readonly changes: readonly Taken[] };
    taken.push(...changes);
    const message = outcome === "applied" ? null : "Kabir fixed it first";
    return ok({ answers: changes.map(({ id }) => ({ id, outcome, message })) });
  };
  const api = incidentsApi(ME, incidentsFixture({ incidents: [LIGHTS] }), { [CHANGES]: take });
  const fetchImpl: FetchFn = (input, init) => {
    if (!isThere) return Promise.reject(new TypeError("Network request failed"));
    return isOver ? Promise.resolve(failure("unauthenticated", 401)) : api.fetch(input, init);
  };
  const keeper = new DayKeeper({ file: testFile(), random });
  await (await keeper.open("/me"))?.answered(ME);
  await keeper.learn(ME.principal.userId, NAMED);
  await renderWithApi(<IncidentsPage wedding={weddingFixture()} />, fetchImpl, { kept: keeper });
  await screen.findByText("The lights went out");
  const signal = (isOn: boolean) =>
    act(async () => {
      isThere = isOn;
      onlineManager.setOnline(isOn);
    });
  return { api, keeper, taken, signal, end: () => (isOver = true) };
}

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const write = async (text: string) => {
  await press("incident-note");
  await fireEvent.changeText(await screen.findByTestId("incident-words"), text);
  await press("incident-words-save");
};

beforeEach(() => setToday(NOW));
afterEach(() => onlineManager.setOnline(true));

describe("a wedding's day without a signal", () => {
  it("goes on: what is done shows at once, waits in order, and is sent once when the signal is back", async () => {
    const { api, taken, signal } = await phone();
    await signal(false);
    await press("incident-on-it");
    await write("Half the hall is dark");
    const kept = await screen.findAllByText(
      "Kept on this phone. It goes out when there’s a signal",
    );
    expect(kept.length).toBeGreaterThan(0);
    expect(await screen.findByLabelText(/Half the hall is dark/)).toBeOnTheScreen();
    expect(screen.queryByTestId("incident-on-it")).toBeNull();
    expect(taken).toEqual([]);
    await signal(true);
    await waitFor(() => expect(taken).toHaveLength(2));
    expect(taken.map(({ kind }) => kind)).toEqual(["incident_move", "incident_note"]);
    expect(written(api).map(({ path }) => path)).toEqual([CHANGES]);
  });

  it("says at once why something wasn't taken, and shows it as AMPM has it", async () => {
    const { taken } = await phone("clashed");
    await press("incident-on-it");
    expect(await screen.findByText("Kabir fixed it first")).toBeOnTheScreen();
    expect(taken).toHaveLength(1);
    expect(await screen.findByTestId("incident-on-it")).toBeOnTheScreen();
  });

  it("shows nothing more once AMPM ends the session, though the page is open", async () => {
    const { keeper, end } = await phone();
    end();
    // Whatever is asked next says so, though it has nothing to do with this page.
    await act(async () => void (await keeper.signedOut()));
    await waitFor(() => expect(screen.queryByText("The lights went out")).toBeNull());
    expect(await keeper.waiting()).toBeNull();
  });
});
