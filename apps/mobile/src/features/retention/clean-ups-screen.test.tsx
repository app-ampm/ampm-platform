import { retentionPolicy, type RetentionProposal } from "@ampm/core";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  candidateFixture,
  ok,
  REQUEST_ID,
  renderWithApi,
  routedFetch,
  SECOND_REQUEST_ID,
} from "../hotel-intake-admin/hotel-intake-admin.test-utils";
import { CleanUpsScreen } from "./clean-ups-screen";

/* The clean-ups page (Slice 14d, D-201; AC-15.8, AC-27.3, D-395). Synthetic data only. */

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

const CANDIDATES = "/admin/hotel-intake/retention-candidates";
const AS_OF = "2026-12-16T09:00:00.000Z";
const PROPOSALS = "/admin/retention";
const WEDDING = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";
const OTHER = "0192f3a0-7d3e-7b1a-9c2f-0000000000a2";
const GOING = "0192f3a0-7d3e-7b1a-9c2f-0000000000a3";

const proposal = (over: Partial<RetentionProposal> = {}): RetentionProposal => ({
  ...{ id: WEDDING, kind: "guests", subject: "Kapoor & Shah", count: 240 },
  ...{ goesOn: "2026-12-16", isLate: true, kept: null, isGoing: false },
  ...over,
});

const noForms = () => ok({ asOf: AS_OF, candidates: [] });
const listed = (items: readonly RetentionProposal[], isMore = false) =>
  ok({ periods: retentionPolicy.parse({}), items, isMore });

/** The page with these waiting, and what is sent to each answer. */
async function showProposals(items: readonly RetentionProposal[], answer?: object) {
  const sent: unknown[] = [];
  const answers = (init?: RequestInit) => {
    sent.push(typeof init?.body === "string" ? JSON.parse(init.body) : null);
    return ok({ items: [answer] });
  };
  const fetch = routedFetch({
    [CANDIDATES]: noForms,
    [PROPOSALS]: () => listed(items),
    [`${PROPOSALS}/approve`]: answers,
    [`${PROPOSALS}/keep`]: answers,
  });
  await renderWithApi(<CleanUpsScreen />, fetch);
  await screen.findByTestId(`retention-group-${items[0]?.kind}`);
  return sent;
}

describe("CleanUpsScreen", () => {
  it("says when nothing is due", async () => {
    const fetch = routedFetch({ [CANDIDATES]: noForms, [PROPOSALS]: () => listed([]) });
    await renderWithApi(<CleanUpsScreen />, fetch);
    expect(await screen.findByText("Nothing to clear")).toBeOnTheScreen();
  });

  it("clears only the chosen forms of a kind, after asking", async () => {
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
      [PROPOSALS]: () => listed([]),
      [`${CANDIDATES}/approve`]: (init) => {
        posted.push(typeof init?.body === "string" ? JSON.parse(init.body) : null);
        return ok({
          items: [{ requestId: REQUEST_ID, outcome: "applied", people: 0, files: 0, traces: 3 }],
        });
      },
    });
    await renderWithApi(<CleanUpsScreen />, fetch);
    expect(await screen.findByText("Traces of old codes")).toBeOnTheScreen();
    expect(screen.getByText("People on forms we used")).toBeOnTheScreen();
    expect(screen.getByText("2 people")).toBeOnTheScreen();
    await fireEvent.press(
      within(screen.getByTestId("retention-group-traces")).getByRole("checkbox", {
        name: /^Hotel Lake View, HIR-0042/,
      }),
    );
    await fireEvent.press(screen.getByTestId("retention-approve-traces"));
    await fireEvent.press(await screen.findByTestId("retention-confirm-traces-confirm"));
    await waitFor(() => expect(posted).toEqual([{ category: "traces", requestIds: [REQUEST_ID] }]));
    expect(await screen.findByText("Cleared 1 form")).toBeOnTheScreen();
  });

  it("says what of a wedding goes, and deletes only what was chosen, after asking", async () => {
    const answer = { id: WEDDING, outcome: "cleared", count: 240 };
    const papers = proposal({ id: OTHER, kind: "identity_documents", count: 1, isLate: false });
    const sent = await showProposals([proposal(), papers], answer);
    expect(screen.getByText("240 guests. Was due by 16 December 2026")).toBeOnTheScreen();
    expect(screen.getByText("1 document. Due by 16 December 2026")).toBeOnTheScreen();
    expect(screen.getByText(/We keep them for 12 months after the wedding/)).toBeOnTheScreen();
    expect(screen.getByTestId("retention-approve-guests")).toBeDisabled();

    await fireEvent.press(screen.getByTestId(`retention-proposal-${WEDDING}`));
    await fireEvent.press(screen.getByText("Delete 1"));
    expect(await screen.findByText("Delete this for good?")).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await fireEvent.press(screen.getByTestId("retention-confirm-guests-confirm"));
    await waitFor(() => expect(sent).toEqual([{ ids: [WEDDING] }]));
    expect(await screen.findByText("Deleted 1")).toBeOnTheScreen();
  });

  it("keeps something longer only with a time and a reason", async () => {
    const lead = proposal({ kind: "leads", subject: "Priya Rao", count: 1 });
    const sent = await showProposals([lead], { id: WEDDING, outcome: "kept", count: 1 });
    expect(screen.getByText("Was due by 16 December 2026")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("retention-all-leads"));
    await fireEvent.press(screen.getByTestId("retention-longer-leads"));
    await fireEvent.press(await screen.findByTestId("retention-keep"));
    expect(await screen.findByText("Choose how long")).toBeOnTheScreen();
    expect(screen.getByText("Say why they stay")).toBeOnTheScreen();
    expect(sent).toEqual([]);

    await fireEvent.press(screen.getByTestId("retention-span-90"));
    await fireEvent.changeText(screen.getByTestId("retention-reason"), " They may come back ");
    await fireEvent.press(screen.getByTestId("retention-keep"));
    const said = { ids: [WEDDING], days: 90, reason: "They may come back" };
    await waitFor(() => expect(sent).toEqual([said]));
    expect(await screen.findByText("1 kept longer")).toBeOnTheScreen();
  });

  it("leaves the kept ones out of Choose all, and offers nothing for one that is going", async () => {
    const kept = { until: "2027-03-26", reason: "The bill is open", by: "Asha Rao" };
    const items = [
      proposal(),
      proposal({ id: OTHER, subject: "Mehta & Iyer", kept }),
      proposal({ id: GOING, subject: "Bose & Sen", isGoing: true }),
    ];
    await showProposals(items);
    expect(screen.getByText("1 to decide")).toBeOnTheScreen();
    const line = "240 guests. Kept until 26 March 2027 by Asha Rao: The bill is open";
    expect(screen.getByText(line)).toBeOnTheScreen();
    expect(screen.getByTestId(`retention-going-${GOING}`)).toHaveTextContent(/Bose & Sen: agreed/);
    expect(screen.queryByTestId(`retention-proposal-${GOING}`)).toBeNull();
    await fireEvent.press(screen.getByTestId("retention-all-guests"));
    expect(screen.getByText("Delete 1")).toBeOnTheScreen();
  });

  it("has no Choose all where everything was kept, and still lets one go", async () => {
    const kept = { until: "2027-03-26", reason: "The bill is open", by: null };
    await showProposals([proposal({ kept })]);
    expect(screen.queryByTestId("retention-all-guests")).toBeNull();
    await fireEvent.press(screen.getByTestId(`retention-proposal-${WEDDING}`));
    expect(screen.getByText("Delete 1")).toBeOnTheScreen();
  });
});
