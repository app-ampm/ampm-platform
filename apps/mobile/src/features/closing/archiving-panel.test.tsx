import type { StaffRoleCode, WeddingArchiving } from "@ampm/core";

import { failure, ok, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import { dayMe } from "../wedding-readiness/readiness.test-utils";
import { renderWithApi, weddingFixture, written } from "../weddings/weddings.test-utils";
import { closingApi, settledList, WEDDING } from "./closing-list.test-utils";
import { ClosingPage } from "./closing-page";

/* What becomes of a closed wedding, on the closing page (TW-45, AC-15.7, D-429). */

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

const PM = { by: "Priya Menon", at: "2027-05-21T06:00:00.000Z" };
const ASHA = { by: "Asha Admin", at: "2027-05-22T06:00:00.000Z" };
const WHY = "Their lawyer asked for it";

const archivingFixture = (extra: Partial<WeddingArchiving> = {}): WeddingArchiving => ({
  ...{ readUntil: "2027-05-20", isReading: false, archived: null, asked: null, refused: null },
  ...{ again: null, againDays: 30, ...extra },
});

interface Given {
  readonly role?: StaffRoleCode;
  readonly status?: "closure" | "closed";
  readonly archiving?: Partial<WeddingArchiving>;
  readonly routes?: Readonly<Record<string, Route>>;
}

/** The page of a closed wedding; each step answers with what it leaves behind. */
async function show({ role = "PM", status = "closed", archiving, routes }: Given = {}) {
  const at = `${WEDDING}/archiving`;
  const list = { ...settledList(), closedOn: "2027-02-20", readUntil: "2027-05-20" };
  const api = closingApi(dayMe(role), list, {
    [at]: () => ok(archivingFixture(archiving)),
    [`${at}/ask`]: () => ok(archivingFixture({ asked: PM })),
    [`${at}/approve`]: () => ok(archivingFixture({ archived: ASHA })),
    [`${at}/refuse`]: () => ok(archivingFixture({ refused: { ...ASHA, reason: WHY } })),
    [`${at}/read-again`]: () => ok(archivingFixture({ isReading: true, readUntil: "2027-06-21" })),
    [`${WEDDING}/gallery`]: () => ok({ gallery: null }),
    [`${WEDDING}/feedback`]: () => ok({ items: [] }),
    ...routes,
  });
  const wedding = weddingFixture({ status, dateFrom: "2027-02-12", dateTo: "2027-02-14" });
  await renderWithApi(<ClosingPage wedding={wedding} onMove={jest.fn()} />, api.fetch);
  return api;
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const sent = (step: string, body: object = {}) => ({
  ...{ method: "POST", path: `${WEDDING}/archiving/${step}`, body },
});

beforeEach(() => setToday("2027-05-22T11:00:00+05:30"));

describe("a closed wedding its family has read to the end", () => {
  it("is asked for by the Project Manager, and then waits for a yes", async () => {
    const api = await show();
    expect(
      await screen.findByText("Its family read it until 20 May 2027, and no longer opens it."),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("archiving-approve")).toBeNull();
    expect(screen.queryByTestId("archiving-read-again")).toBeNull();
    await press("archiving-ask");
    await press("archiving-sheet-confirm");
    await waitFor(() => expect(written(api)).toMatchObject([sent("ask")]));
    expect(await screen.findByText("Asked for")).toBeOnTheScreen();
    expect(screen.getByText("Priya Menon asked to archive it on 21 May 2027.")).toBeOnTheScreen();
    expect(screen.queryByTestId("archiving-ask")).toBeNull();
  });

  it("is archived by a Super Admin, who can let its family read it again", async () => {
    const api = await show({ role: "SA", archiving: { asked: PM } });
    await press("archiving-approve");
    expect(await screen.findByText(/nothing is deleted. You can let the family/)).toBeOnTheScreen();
    await press("archiving-sheet-confirm");
    expect(
      await screen.findByText(
        "Archived by Asha Admin on 22 May 2027. The team still reads all of it.",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("archiving-approve")).toBeNull();
    await press("archiving-read-again");
    expect(await screen.findByText(/everything until 21 June 2027, and change/)).toBeOnTheScreen();
    await press("archiving-sheet-confirm");
    expect(await screen.findByText("Say why")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("archiving-sheet-reason"), ` ${WHY} `);
    await press("archiving-sheet-confirm");
    await waitFor(() =>
      expect(written(api)).toMatchObject([sent("approve"), sent("read-again", { reason: WHY })]),
    );
    expect(
      await screen.findByText(
        "Its family reads all of it until 21 June 2027. It can be archived after that.",
      ),
    ).toBeOnTheScreen();
    // They read it as long as they could be let in now.
    expect(screen.queryByTestId("archiving-read-again")).toBeNull();
  });

  it("waits a while longer when a Super Admin says not yet, and why", async () => {
    const api = await show({ role: "SA", archiving: { asked: PM } });
    await press("archiving-refuse");
    await fireEvent.changeText(await screen.findByTestId("archiving-sheet-reason"), WHY);
    await press("archiving-sheet-confirm");
    await waitFor(() => expect(written(api)).toMatchObject([sent("refuse", { reason: WHY })]));
    const said = `Not yet, said Asha Admin on 22 May 2027: ${WHY}`;
    expect(await screen.findByText(said)).toBeOnTheScreen();
    await screen.unmount();
    await show({ archiving: { refused: { ...ASHA, reason: WHY } } });
    expect(await screen.findByText(said)).toBeOnTheScreen();
    expect(screen.getByTestId("archiving-ask")).toBeOnTheScreen();
  });

  it("says who let the family in again, and offers nothing while they read it", async () => {
    const again = { ...ASHA, reason: WHY };
    await show({ archiving: { isReading: true, readUntil: "2027-06-21", again } });
    expect(
      await screen.findByText(`The family was let in again by Asha Admin on 22 May 2027: ${WHY}`),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("archiving-ask")).toBeNull();
  });
});

describe("the panel of what becomes of it", () => {
  it("is there for a closed wedding alone, and for those who close weddings", async () => {
    await show({ status: "closure" });
    expect(await screen.findByTestId("closing-list")).toBeOnTheScreen();
    expect(screen.queryByTestId("closing-archiving")).toBeNull();
    await screen.unmount();
    const api = await show({ role: "FA" });
    expect(await screen.findByTestId("wedding-closing")).toBeOnTheScreen();
    expect(screen.queryByTestId("closing-archiving")).toBeNull();
    expect(api.sent.filter(({ path }) => path.endsWith("/archiving"))).toEqual([]);
  });

  it("says when it can't be read, and tries again", async () => {
    let isDown = true;
    const answer: Route = () =>
      isDown ? failure("internal", 500) : ok(archivingFixture({ archived: ASHA }));
    await show({ routes: { [`${WEDDING}/archiving`]: answer } });
    const retry = await screen.findByRole("button", { name: /try again/i });
    isDown = false;
    await fireEvent.press(retry);
    expect(await screen.findByText("Archived")).toBeOnTheScreen();
  });
});
