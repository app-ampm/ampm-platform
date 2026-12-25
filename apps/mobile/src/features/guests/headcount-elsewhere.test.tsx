import { FactRows } from "@/components/fact-rows";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { FunctionComingPanel } from "./function-coming-panel";
import {
  guestsApi,
  guestsMe,
  HALDI_ID,
  headcountFixture,
  ok,
  renderWithApi,
  TODAY,
  WEDDING,
  WEDDING_ID,
  type WeddingsApi,
} from "./guests.test-utils";
import { useHeadcountFact } from "./use-headcount-fact";

/* The headcount's numbers where they are said again: on the wedding's own page and on a function's (AC-11.6). */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const COUNT = `${WEDDING}/guests/headcount`;

function Pages() {
  const headcount = useHeadcountFact(WEDDING_ID);
  return (
    <>
      <FactRows items={headcount ? [headcount] : []} testID="facts" />
      <FunctionComingPanel projectId={WEDDING_ID} functionId={HALDI_ID} />
    </>
  );
}

const show = (api: WeddingsApi) => renderWithApi(<Pages />, api.fetch);

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

it("says on the wedding where its replies stand, with the way to the headcount", async () => {
  await show(guestsApi(guestsMe(["PM"])));
  expect(
    await screen.findByText("25 of 40 people coming, 3 households to answer"),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("wedding-headcount-link"));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: "/guests/headcount",
    params: { wedding: WEDDING_ID },
  });
});

it("says on a function how many come to it, with the way to those asked", async () => {
  await show(guestsApi(guestsMe(["HL"])));
  const panel = within(await screen.findByTestId("function-coming"));
  for (const words of ["22", "Of 30 asked", "3", "1", "4"]) {
    expect(panel.getByText(words)).toBeOnTheScreen();
  }
  await fireEvent.press(panel.getByTestId("function-guests-link"));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: "/guests",
    params: { wedding: WEDDING_ID, function: HALDI_ID },
  });
});

it("says nothing until somebody is asked to a function", async () => {
  const nobody = headcountFixture({
    functions: headcountFixture().functions.map((fn) => ({ ...fn, invited: 0, coming: 0 })),
    people: { invited: 0, coming: 0, waiting: 0 },
    households: { invited: 0, waiting: 0 },
  });
  const api = guestsApi(guestsMe(["PM"]), { [COUNT]: () => ok(nobody) });
  await show(api);
  await waitFor(() => expect(api.sent.map(({ path }) => path)).toContain(COUNT));
  expect(screen.queryByTestId("function-coming")).toBeNull();
  expect(screen.queryByTestId("fact-headcount")).toBeNull();
});

it("asks for nothing while the guest list is off, or for a role that reads no replies", async () => {
  for (const me of [guestsMe(["PM"], { features: ["weddings"] }), guestsMe(["CD"])]) {
    const api = guestsApi(me);
    const view = await show(api);
    await waitFor(() => expect(api.sent.map(({ path }) => path)).toContain("/me"));
    expect(api.sent.map(({ path }) => path)).not.toContain(COUNT);
    await view.unmount();
  }
});
