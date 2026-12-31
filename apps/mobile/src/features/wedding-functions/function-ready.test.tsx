import type { MeResponse, WeddingReadiness } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  dayMe,
  FLOWERS,
  HALDI_ID,
  HEADCOUNT,
  PERMIT,
  READINESS,
  readinessApi,
  readinessFixture,
  SANGEET_ID,
  SOUND,
  THE_WEEK_BEFORE,
} from "../wedding-readiness/readiness.test-utils";
import { renderWithApi, WEDDING_ID, weddingFixture } from "../weddings/weddings.test-utils";
import { FunctionReady } from "./function-ready";

/* What has to be right before a function, to read on its own page (AFuncTeam); the checks' own page ticks them. */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

type Shown = Parameters<typeof FunctionReady>[0]["fn"];
const SANGEET: Shown = { id: SANGEET_ID, name: "Sangeet", status: "planned" };

const show = async (
  fn: Shown = SANGEET,
  me: MeResponse = dayMe("HL"),
  readiness: WeddingReadiness = readinessFixture(),
) => {
  const api = readinessApi(me, readiness);
  await renderWithApi(<FunctionReady wedding={weddingFixture()} fn={fn} />, api.fetch);
  return api;
};
const spoken = (checkId: string) =>
  screen.getByTestId(`function-check-${checkId}`).props.accessibilityLabel as string;

beforeEach(() => {
  setToday(THE_WEEK_BEFORE);
  mockPush.mockClear();
});

it("counts what must be right, and says of each check whose it is and how it stands", async () => {
  await show();
  const part = within(await screen.findByTestId("function-ready"));
  // The flowers are not a must, so they are in the list and not in the count.
  expect(part.getByRole("header", { name: "Ready, 1 of 3" })).toBeOnTheScreen();
  expect(spoken(SOUND.id)).toBe("Sound check, Priya Manager, by 13 February, 17:30");
  expect(spoken(PERMIT.id)).toMatch(
    /^Fire permit, Hotel, .*Stuck: The officer comes on Monday, Stuck$/,
  );
  expect(spoken(HEADCOUNT.id)).toMatch(
    /^Headcount sent, Done 5 February, 14:00 by Kabir Hospitality/,
  );
  expect(spoken(FLOWERS.id)).toMatch(/Not a must$/);
  await fireEvent.press(part.getByRole("link", { name: "Open the checks before Sangeet" }));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: "/weddings/[projectId]/readiness",
    params: { projectId: WEDDING_ID },
  });
});

it("says that one has no checks yet", async () => {
  await show({ id: HALDI_ID, name: "Haldi", status: "planned" });
  expect(await screen.findByText(/^Nobody has said yet what has to be right/)).toBeOnTheScreen();
});

it("is not there for one called off, nor for whoever reads no checks", async () => {
  const api = await show({ ...SANGEET, status: "cancelled" });
  await waitFor(() => expect(api.sent.map(({ path }) => path)).toContain(READINESS));
  expect(screen.queryByTestId("function-ready")).toBeNull();
  await screen.unmount();
  const none = await show(SANGEET, dayMe("SM"));
  await waitFor(() => expect(none.sent.length).toBeGreaterThan(0));
  expect(none.sent.map(({ path }) => path)).not.toContain(READINESS);
  expect(screen.queryByText(/^Ready/)).toBeNull();
});
