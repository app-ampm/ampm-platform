import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  candidateFixture,
  ok,
  REQUEST_ID,
  renderWithApi,
  routedFetch,
  SECOND_REQUEST_ID,
} from "./hotel-intake-admin.test-utils";
import { RetentionScreen } from "./retention-screen";

/* The retention clean-ups screen (Slice 14d, D-201). Synthetic data only. */

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

const CANDIDATES = "/admin/hotel-intake/retention-candidates";
const AS_OF = "2026-12-16T09:00:00.000Z";

describe("RetentionScreen", () => {
  it("says when nothing is due", async () => {
    const fetch = routedFetch({ [CANDIDATES]: () => ok({ asOf: AS_OF, candidates: [] }) });
    await renderWithApi(<RetentionScreen />, fetch);
    expect(await screen.findByText("Nothing is due")).toBeOnTheScreen();
  });

  it("approves only the chosen requests of a category, behind a confirm", async () => {
    const posted: unknown[] = [];
    const candidates = [
      candidateFixture(),
      candidateFixture({
        requestId: SECOND_REQUEST_ID,
        reference: "HIR-0043",
        hotelName: "Amber Haveli",
      }),
      candidateFixture({ category: "merged_contributors", people: 2, traces: 0 }),
    ];
    const fetch = routedFetch({
      [CANDIDATES]: () => ok({ asOf: AS_OF, candidates }),
      [`${CANDIDATES}/approve`]: (init) => {
        posted.push(typeof init?.body === "string" ? JSON.parse(init.body) : null);
        return ok({
          items: [{ requestId: REQUEST_ID, outcome: "applied", people: 0, files: 0, traces: 3 }],
        });
      },
    });
    await renderWithApi(<RetentionScreen />, fetch);
    expect(await screen.findByText("Code and consent traces")).toBeOnTheScreen();
    expect(screen.getByText("Contributors on merged requests")).toBeOnTheScreen();
    expect(screen.getByText("2 people")).toBeOnTheScreen();
    await fireEvent.press(
      within(screen.getByTestId("retention-group-traces")).getByRole("checkbox", {
        name: /^Hotel Lake View · HIR-0042/,
      }),
    );
    await fireEvent.press(screen.getByTestId("retention-approve-traces"));
    await fireEvent.press(await screen.findByTestId("retention-confirm-traces-confirm"));
    await waitFor(() => expect(posted).toEqual([{ category: "traces", requestIds: [REQUEST_ID] }]));
    expect(await screen.findByText("Applied to 1 request")).toBeOnTheScreen();
  });
});
