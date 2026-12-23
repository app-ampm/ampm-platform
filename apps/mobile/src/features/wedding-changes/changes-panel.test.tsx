import type { MeResponse, WeddingChange } from "@ampm/core";

import { failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { onBothWeddings } from "../tasks/tasks.test-utils";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsApi,
  weddingsMe,
} from "../weddings/weddings.test-utils";
import { ChangesPanel } from "./changes-panel";
import { changeFixture, FACTS, REQUEST, TASK_OF_YOURS } from "./changes.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const CHANGES = `/projects-admin/weddings/${WEDDING_ID}/changes`;
const DATES = changeFixture(FACTS.dates);
const YES = changeFixture(FACTS.request, { id: "018f0000-0000-7000-8000-0000000d0002" });

const open = (
  items: readonly WeddingChange[],
  {
    me = onBothWeddings(priyasMe()),
    isOfMoney = false,
  }: { me?: MeResponse; isOfMoney?: boolean } = {},
) =>
  renderWithApi(
    <ChangesPanel wedding={weddingFixture()} isOfMoney={isOfMoney} />,
    weddingsApi(me, { [CHANGES]: () => ok({ items }) }).fetch,
  );

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

describe("the changes still to look at (TW-32, TW-36, D-327)", () => {
  it("says what changed and who has still to look, and opens the reader's own task", async () => {
    await open([DATES, YES]);
    expect(await screen.findByRole("header", { name: "Two changes to look at" })).toBeOnTheScreen();
    const dates = within(screen.getByTestId(`change-${DATES.id}`));
    expect(dates.getByText("The wedding has new dates")).toBeOnTheScreen();
    expect(
      dates.getByText("By Eva Admin, 5 Nov. Still to look: you and Zoya Creative"),
    ).toBeOnTheScreen();
    await fireEvent.press(dates.getByTestId("change-look"));
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ params: { taskId: TASK_OF_YOURS } }),
    );
  });

  it("leads to the family's request", async () => {
    await open([YES], { me: weddingsMe(["FA"]) });
    await fireEvent.press(await screen.findByTestId("change-request"));
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ params: { requestId: REQUEST.id } }),
    );
  });

  it("has only what is about money on the budget", async () => {
    await open([DATES, YES], { isOfMoney: true });
    expect(await screen.findByRole("header", { name: "One change to look at" })).toBeOnTheScreen();
    expect(screen.queryByTestId(`change-${DATES.id}`)).toBeNull();
  });

  it("says when it can't be read", async () => {
    const api = weddingsApi(priyasMe(), { [CHANGES]: () => failure("internal", 500) });
    await renderWithApi(<ChangesPanel wedding={weddingFixture()} />, api.fetch);
    expect(await screen.findByText("Changes to look at")).toBeOnTheScreen();
  });
});
