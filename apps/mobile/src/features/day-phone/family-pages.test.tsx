import { onlineManager } from "@tanstack/react-query";
import type { ReactElement } from "react";

import { phoneOf } from "@ampm/api-client";
import { meResponse } from "@ampm/core";

import { EVERY_FILE } from "@/features/family-files/family-files.fixtures";
import { OWN_WEDDING, SANGEET } from "@/features/own-weddings/own-weddings.fixtures";
import { failure, type Handler } from "@/features/portal/portal.fixtures";
import type * as RouterStub from "@/features/portal/portal.test-router";
import { PortalScreen } from "@/features/portal/portal-screen";
import { WeddingFunctionScreen } from "@/features/portal/wedding-function-screen";
import { WeddingScreen } from "@/features/portal/wedding-screen";
import { DayKeeper } from "@/lib/day-store/day-keeper";
import { testFile } from "@/lib/day-store/day-store.test-utils";
import { setAccessToken } from "@/lib/session";

import { createTestQueryClient, offlineFetch, renderWithApi, TEST_API_BASE } from "../../test/api";
import { setToday } from "../../test/clock";
import { screen, waitFor } from "../../test/render";
import { FAMILY_ME, FAMILY_NOW, familyDayApi } from "./family.test-utils";
import { pullWeddings } from "./pull-weddings";

/* App-Offline (CP-20, D-417): a family's wedding opens on their phone without a signal, to read. */

jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("@/features/portal/portal.test-router").expoRouterStub({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
);

let made = 0;
const random = () => `00000000-0000-4000-8000-${String((made += 1)).padStart(12, "0")}`;
const file = testFile();
/** Every address the phone asked AMPM for. */
const asked: string[] = [];
const OF = `/projects/weddings/${OWN_WEDDING.id}`;
const FUNCTION_AT = `GET ${OF}/functions/${SANGEET.id}`;

/** The family's phone as it is once it has read everything ahead. */
async function pulled(extra: Readonly<Record<string, Handler>> = {}): Promise<DayKeeper> {
  const keeper = new DayKeeper({ file, random });
  await keeper.forget();
  asked.length = 0;
  const api = familyDayApi(extra);
  const noting: typeof fetch = (input, init) => {
    asked.push(new URL(String(input)).pathname);
    return api(input, init);
  };
  const { client } = phoneOf(keeper)({
    asked: { baseUrl: TEST_API_BASE, fetch: noting },
    queries: createTestQueryClient(),
  });
  await client.request("/me", { schema: meResponse });
  await pullWeddings({
    ...{ api: client, keeper, me: FAMILY_ME },
    ...{ signal: new AbortController().signal, now: new Date(FAMILY_NOW) },
  });
  return keeper;
}

async function open(page: ReactElement, extra: Readonly<Record<string, Handler>> = {}) {
  const kept = await pulled(extra);
  onlineManager.setOnline(false);
  await renderWithApi(page, offlineFetch, { kept });
}

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday(FAMILY_NOW);
});
afterEach(() => onlineManager.setOnline(true));

describe("a family's home without a signal", () => {
  it("shows each function with a tick, and says what is on the phone and what isn't", async () => {
    await open(<PortalScreen />);
    expect(
      await screen.findByRole("header", { name: "Your wedding still opens" }),
    ).toBeOnTheScreen();
    expect(
      await screen.findByText(
        "The programme, the list of your files and your guest numbers are on this phone.",
      ),
    ).toBeOnTheScreen();
    expect(await screen.findByText("Sat 13 Feb, 7:30 pm, Lakeside Lawn")).toBeOnTheScreen();
    expect(await screen.findByLabelText(/^Sangeet, .*on this phone$/)).toBeOnTheScreen();
    expect(screen.getByText(/^Approving and paying need a signal/)).toBeOnTheScreen();
    expect(screen.queryByText("Try again")).toBeNull();
  });

  it("has no tick on a function whose programme never came", async () => {
    await open(<PortalScreen />, { [FUNCTION_AT]: () => failure("internal", 500) });
    expect(await screen.findByTestId(`kept-function-${SANGEET.id}`)).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByLabelText(/on this phone$/)).toBeNull());
  });
});

const PAGES: readonly (readonly [string, ReactElement, string])[] = [
  ["the programme", <WeddingScreen key="page" />, "Sangeet"],
  [
    "a function, hour by hour",
    <WeddingFunctionScreen key="page" functionId={SANGEET.id} weddingId={OWN_WEDDING.id} />,
    "Welcome drinks and dhol",
  ],
  ["the list of their files", <WeddingScreen key="page" section="files" />, EVERY_FILE[0].title],
  ["how many come", <WeddingScreen key="page" section="guests" />, "251 are coming"],
  ["what is settled", <WeddingScreen key="page" section="about" />, "Ritu Kapoor"],
];

it.each(PAGES)("opens %s", async (_name, page, words) => {
  await open(page);
  expect((await screen.findAllByText(words)).length).toBeGreaterThan(0);
  await waitFor(() => expect(screen.queryByText("Try again")).toBeNull());
});

it("says in place of the households that they need a signal", async () => {
  await open(<WeddingScreen section="guests" />);
  expect(await screen.findByText("Who is in each household needs a signal.")).toBeOnTheScreen();
  expect(screen.queryByText("Households")).toBeNull();
});

it("asks ahead for that and nothing else", async () => {
  await pulled();
  const parts = ["", "/functions", `/functions/${SANGEET.id}`, "/files"];
  expect(asked).toEqual([
    "/me",
    "/day-phone/own-weddings",
    ...[...parts, "/guests", "/travel", "/rooms"].map((part) => `${OF}${part}`),
  ]);
  expect(file.text()).toContain("Lakeside Lawn");
});
