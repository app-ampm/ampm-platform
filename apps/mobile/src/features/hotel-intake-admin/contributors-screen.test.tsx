import { fireEvent, screen, waitFor } from "../../test/render";
import { ContributorsScreen } from "./contributors-screen";
import {
  CONTRIBUTOR_ID,
  contributorFixture,
  ok,
  renderWithApi,
  routedFetch,
  type FetchFn,
} from "./hotel-intake-admin.test-utils";

/* The Super Admin's contributor tool (Slice 14d, D-201). Synthetic data only. */

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn() }),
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
  expect(screen.getByText("Find a contributor")).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText("Name or mobile"), "As");
  await fireEvent.press(await screen.findByLabelText(/^Asha Rao, Front office manager/));
  expect(await screen.findByText("Contributor")).toBeOnTheScreen();
}

describe("ContributorsScreen", () => {
  it("asks nothing below two characters, then finds and corrects a contributor", async () => {
    const calls: Call[] = [];
    await renderWithApi(<ContributorsScreen />, contributorsApi(calls));
    await fireEvent.changeText(screen.getByLabelText("Name or mobile"), "A");
    expect(screen.getByText("Find a contributor")).toBeOnTheScreen();
    expect(calls).toEqual([]);
    await fireEvent.changeText(screen.getByLabelText("Name or mobile"), "As");
    await fireEvent.press(await screen.findByLabelText(/^Asha Rao, Front office manager/));
    await fireEvent.press(await screen.findByTestId("contributor-correct"));
    await fireEvent.changeText(await screen.findByLabelText("Designation"), "General manager");
    await fireEvent.press(screen.getByTestId("contributor-correct-submit"));
    await waitFor(() =>
      expect(calls.find((call) => call.method === "PATCH")).toEqual({
        method: "PATCH",
        path: `${BASE}/${CONTRIBUTOR_ID}`,
        body: { designation: "General manager" },
      }),
    );
    expect(await screen.findByText("General manager")).toBeOnTheScreen();
  });

  it("will not save a correction that changes nothing", async () => {
    const calls: Call[] = [];
    await findAsha(calls);
    await fireEvent.press(screen.getByTestId("contributor-correct"));
    await fireEvent.press(await screen.findByTestId("contributor-correct-submit"));
    expect(await screen.findByTestId("contributor-correct-refusal")).toBeOnTheScreen();
    expect(calls.filter((call) => call.method === "PATCH")).toEqual([]);
  });

  it("masks a contributor only with a reason, then shows them masked with only Export left", async () => {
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
    expect(await screen.findByText("Masked contributor")).toBeOnTheScreen();
    expect(screen.getByTestId("contributor-export")).toBeOnTheScreen();
    expect(screen.queryByTestId("contributor-mask")).toBeNull();
  });
});
