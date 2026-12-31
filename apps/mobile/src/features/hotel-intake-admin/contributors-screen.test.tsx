import { withTeamLook } from "@/navigation/team-look.fixtures";

import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { ContributorsScreen } from "./contributors-screen";
import {
  CONTRIBUTOR_ID,
  contributorFixture,
  failure,
  ok,
  renderWithApi,
  routedFetch,
  type FetchFn,
} from "./hotel-intake-admin.test-utils";

/* The Super Admin's contributor tool (Slice 14d, D-201). Synthetic data only. */

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: mockReplace, push: jest.fn() }),
}));

const BASE = `/admin/hotel-intake/contributors`;

interface Call {
  readonly method: string;
  readonly path: string;
  readonly body: unknown;
}

/** The contributor routes, each call recorded. */
function contributorsApi(calls: Call[]): FetchFn {
  const record = (path: string) => (init: RequestInit | undefined) => {
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    calls.push({ method: init?.method ?? "GET", path, body });
    return { body, method: init?.method ?? "GET" };
  };
  return routedFetch({
    [BASE]: (init) => {
      record(BASE)(init);
      return ok({ items: [contributorFixture()], nextCursor: null });
    },
    [`${BASE}/${CONTRIBUTOR_ID}`]: (init) => {
      const { body } = record(`${BASE}/${CONTRIBUTOR_ID}`)(init);
      return ok(contributorFixture(body ?? {}));
    },
    [`${BASE}/${CONTRIBUTOR_ID}/mask`]: (init) => {
      record(`${BASE}/${CONTRIBUTOR_ID}/mask`)(init);
      const masked = contributorFixture({
        fullName: "",
        designation: "",
        phone: "",
        maskedAt: "2026-12-16T09:00:00.000Z",
        removedAt: "2026-12-16T09:00:00.000Z",
      });
      return ok({
        contributor: masked,
        cleared: { challenges: 1, consents: 2, corrections: 0, changes: 1 },
      });
    },
  });
}

async function findAsha(calls: Call[]): Promise<void> {
  await renderWithApi(<ContributorsScreen />, contributorsApi(calls));
  expect(screen.getByText("Find someone")).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText("Name or mobile"), "As");
  await fireEvent.press(await screen.findByLabelText(/^Asha Rao, Front office manager/));
  const sheet = within(await screen.findByTestId("contributor-detail-content"));
  expect(sheet.getByText("+919876543210")).toBeOnTheScreen();
  expect(sheet.getByText("On the form")).toBeOnTheScreen();
}

describe("ContributorsScreen", () => {
  it("asks nothing below two letters, then finds someone and puts their details right", async () => {
    const calls: Call[] = [];
    await renderWithApi(<ContributorsScreen />, contributorsApi(calls));
    await fireEvent.changeText(screen.getByLabelText("Name or mobile"), "A");
    expect(screen.getByText("Find someone")).toBeOnTheScreen();
    expect(calls).toEqual([]);
    await fireEvent.changeText(screen.getByLabelText("Name or mobile"), "As");
    await fireEvent.press(await screen.findByLabelText(/^Asha Rao, Front office manager/));
    await fireEvent.press(await screen.findByTestId("contributor-correct"));
    await fireEvent.changeText(await screen.findByLabelText("Job"), "General manager");
    await fireEvent.press(screen.getByTestId("contributor-correct-submit"));
    await waitFor(() =>
      expect(calls.find((call) => call.method === "PATCH")).toEqual({
        method: "PATCH",
        path: `${BASE}/${CONTRIBUTOR_ID}`,
        body: { designation: "General manager" },
      }),
    );
    expect(await screen.findByText("Details saved")).toBeOnTheScreen();
    expect(await screen.findByText("General manager")).toBeOnTheScreen();
  });

  it("won't save when nothing has changed", async () => {
    const calls: Call[] = [];
    await findAsha(calls);
    await fireEvent.press(screen.getByTestId("contributor-correct"));
    await fireEvent.press(await screen.findByTestId("contributor-correct-submit"));
    expect(await screen.findByTestId("contributor-correct-refusal")).toBeOnTheScreen();
    expect(calls.filter((call) => call.method === "PATCH")).toEqual([]);
  });

  it("clears someone only with a reason, and then leaves only the download", async () => {
    const calls: Call[] = [];
    await findAsha(calls);
    await fireEvent.press(screen.getByTestId("contributor-mask"));
    await fireEvent.press(await screen.findByTestId("contributor-mask-confirm-confirm"));
    expect(calls.filter((call) => call.method === "POST")).toEqual([]);
    await fireEvent.changeText(
      screen.getByTestId("contributor-mask-reason"),
      "Asked by email to be removed",
    );
    await fireEvent.press(screen.getByTestId("contributor-mask-confirm-confirm"));
    await waitFor(() =>
      expect(calls.find((call) => call.method === "POST")).toEqual({
        method: "POST",
        path: `${BASE}/${CONTRIBUTOR_ID}/mask`,
        body: { reason: "Asked by email to be removed" },
      }),
    );
    expect(await screen.findByRole("header", { name: "Details cleared" })).toBeOnTheScreen();
    expect(screen.getByTestId("contributor-export")).toBeOnTheScreen();
    expect(screen.queryByTestId("contributor-mask")).toBeNull();
  });
});

describe("somebody whose session is over", () => {
  const signedOut = () => failure("unauthenticated", 401);

  it("is asked to sign in before they type anything", async () => {
    await renderWithApi(<ContributorsScreen />, routedFetch({ "/me": signedOut }));
    expect(await screen.findByText("Sign in to find people")).toBeOnTheScreen();
    expect(screen.queryByText("Find someone")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("is asked to when a search is refused, too", async () => {
    const me = withTeamLook({ roles: ["SA"] });
    await renderWithApi(
      <ContributorsScreen />,
      routedFetch({ "/me": () => ok(me), [BASE]: signedOut }),
    );
    await fireEvent.changeText(screen.getByLabelText("Name or mobile"), "As");
    expect(await screen.findByText("Sign in to find people")).toBeOnTheScreen();
  });
});

describe("the contributors on a phone", () => {
  it("have the search open from the start, and the same of each person, one under another", async () => {
    const me = withTeamLook({ roles: ["SA"] });
    await renderWithApi(
      <InNewLook me={me} window="phone">
        <ContributorsScreen />
      </InNewLook>,
      contributorsApi([]),
    );
    expect(screen.queryByTestId("contributors-search-toggle")).toBeNull();
    await fireEvent.changeText(screen.getByTestId("contributors-search"), "As");
    const table = within(await screen.findByTestId("contributors-table"));
    expect(table.getByText("On the form")).toBeOnTheScreen();
    expect(table.getByText("+919876543210")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`contributor-row-${CONTRIBUTOR_ID}`));
    expect(await screen.findByTestId("contributor-detail-content")).toBeOnTheScreen();
  });
});
