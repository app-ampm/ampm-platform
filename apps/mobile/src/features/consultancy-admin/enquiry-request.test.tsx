import type { HotelEnquiryStaffDetailView, MeResponse } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { PROPOSAL_ID, proposalFixture } from "./commercial.fixtures";
import {
  detailFixture,
  ENQUIRY_ID,
  enquiryFixture,
  hotelTeamMeFixture,
  ok,
  page,
  renderWithApi,
  routedFetch,
  workspaceRoutes,
  type Route,
  type SentRequest,
} from "./consultancy-admin.test-utils";
import { EnquiryRequest } from "./enquiry-request";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useIsFocused: () => true,
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
}));

const UPDATE = `PATCH /consultancy-admin/enquiries/${ENQUIRY_ID}`;
const PROPOSALS = "GET /consultancy-admin/proposals";
const SHARE = `POST /consultancy-admin/proposals/${PROPOSAL_ID}/share`;
const REVISE = `POST /consultancy-admin/proposals/${PROPOSAL_ID}/revise`;

interface Setup {
  readonly routes?: Record<string, Route>;
  readonly me?: MeResponse;
}

async function renderRequest(
  enquiry: Partial<HotelEnquiryStaffDetailView> = {},
  { routes = {}, me = hotelTeamMeFixture() }: Setup = {},
): Promise<SentRequest[]> {
  const sent: SentRequest[] = [];
  const answers = {
    ...workspaceRoutes(),
    [UPDATE]: () => ok(enquiryFixture()),
    ...routes,
    "GET /me": () => ok(me),
  };
  await renderWithApi(
    <EnquiryRequest enquiry={detailFixture(enquiry)} onOpenBooking={jest.fn()} />,
    routedFetch(answers, sent),
  );
  return sent;
}

const press = async (name: string | RegExp): Promise<void> => {
  await fireEvent.press(await screen.findByRole("button", { name }));
};
const type = (text: string) => fireEvent.changeText(screen.getByTestId("internal-note-text"), text);
const writes = (sent: readonly SentRequest[]) => sent.filter(({ method }) => method !== "GET");
const bodies = (sent: readonly SentRequest[]) => writes(sent).map(({ body }) => body);

beforeEach(() => mockPush.mockClear());

describe("EnquiryRequest: the two notes", () => {
  it("keeps the client's note and the team's apart, the team's in its panel", async () => {
    await renderRequest({
      notesClient: "Is the lake lawn free on the 13th?",
      notesInternal: "GM away until Monday; 15% off rack rate for 60 rooms.",
    });
    const internal = await screen.findByTestId("enquiry-internal-note");
    expect(within(internal).getByText(uiCopy.internalPanel.label)).toBeOnTheScreen();
    expect(within(internal).getByText(/^GM away until Monday/)).toBeOnTheScreen();
    const client = screen.getByTestId("enquiry-client-note");
    expect(within(client).getByText(/Is the lake lawn free on the 13th\?/)).toBeOnTheScreen();
    expect(within(client).queryByText(uiCopy.internalPanel.label)).toBeNull();
    expect(within(client).queryByText(/GM away/)).toBeNull();
  });

  it("draws no panel and offers no note to a reader it is not sent to", async () => {
    await renderRequest({ notesClient: "Lake lawn?", notesInternal: undefined });
    expect(await screen.findByTestId("enquiry-client-note")).toBeOnTheScreen();
    await screen.findByRole("link", { name: "Draft a proposal" });
    expect(screen.queryByTestId("enquiry-internal-note")).toBeNull();
    expect(screen.queryByRole("button", { name: /team note/ })).toBeNull();
  });

  it("writes the first note", async () => {
    const sent = await renderRequest();
    await press("Add a team note");
    await type(" GM away until Monday ");
    await press("Save note");
    expect(await screen.findByText("Team note saved")).toBeOnTheScreen();
    expect(bodies(sent)).toEqual([{ notesInternal: "GM away until Monday" }]);
    expect(screen.queryByTestId("internal-note-form")).toBeNull();
  });

  it("changes a note, and an empty box removes it", async () => {
    const sent = await renderRequest({ notesInternal: "GM away" });
    await press("Edit the team note");
    expect(screen.getByTestId("internal-note-text")).toHaveDisplayValue("GM away");
    expect(screen.getByRole("button", { name: "Save note" })).toBeDisabled();
    await type("");
    await press("Remove note");
    expect(await screen.findByText("Team note removed")).toBeOnTheScreen();
    expect(bodies(sent)).toEqual([{ notesInternal: null }]);
  });

  it("offers no note to someone who may only read, nor on a closed enquiry", async () => {
    const reader = { ...hotelTeamMeFixture(), roles: ["FA"] } satisfies MeResponse;
    await renderRequest({ notesInternal: "GM away" }, { me: reader });
    expect(await screen.findByTestId("enquiry-internal-note")).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByTestId("proposals-loading")).toBeNull());
    expect(screen.queryByRole("button", { name: /team note/ })).toBeNull();
    await screen.unmount();
    await renderRequest({ notesInternal: "GM away", status: "closed" });
    expect(await screen.findByTestId("enquiry-internal-note")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /team note/ })).toBeNull();
  });
});

describe("EnquiryRequest: the proposal's next step", () => {
  it("sends a draft to the client, then offers a new version", async () => {
    let isSent = false;
    const sent = await renderRequest(
      {},
      {
        routes: {
          [PROPOSALS]: () => page([proposalFixture({ status: isSent ? "shared" : "draft" })]),
          [SHARE]: () => {
            isSent = true;
            return ok(proposalFixture({ status: "shared" }));
          },
        },
      },
    );
    await press("Send version 1 to Ananya Sharma");
    // Sending refreshes the proposals: the version now waits on the client and can only be revised.
    expect(await screen.findByRole("button", { name: "Revise as version 2" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Send version/ })).toBeNull();
    expect(screen.getByText("Version 1 sent to Ananya Sharma")).toBeOnTheScreen();
    expect(writes(sent)).toEqual([
      { method: "POST", path: `/consultancy-admin/proposals/${PROPOSAL_ID}/share`, body: null },
    ]);
  });

  it("opens the version a revision drafts on the page it is written on", async () => {
    const V2_ID = "018f0000-0000-7000-8000-0000000000f9";
    const asked = proposalFixture({ status: "revision_requested" });
    await renderRequest(
      {},
      {
        routes: {
          [PROPOSALS]: () => page([asked]),
          [REVISE]: () => ok(proposalFixture({ id: V2_ID, versionNumber: 2 })),
        },
      },
    );
    expect(
      await screen.findByText(/^The client asked for changes\. Revise it as a new version\./),
    ).toBeOnTheScreen();
    await press("Revise as version 2");
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith(`/enquiries/${ENQUIRY_ID}/proposal?version=${V2_ID}`),
    );
  });

  it("offers neither once the client has decided", async () => {
    await renderRequest(
      {},
      { routes: { [PROPOSALS]: () => page([proposalFixture({ status: "accepted" })]) } },
    );
    expect(await screen.findByText(/^Accepted by the client/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^(Send|Revise)/ })).toBeNull();
  });

  it("has one button to draft it with once the hotel has quoted: the next step's", async () => {
    const quoted = { status: "proposal_received" } as const;
    await renderRequest(quoted, { routes: { [PROPOSALS]: () => page([]) } });
    const next = within(await screen.findByTestId("enquiry-next-step"));
    expect(await next.findByRole("link", { name: "Draft a proposal" })).toBeOnTheScreen();
    await screen.findByText(/^None yet\. Once the hotel has quoted/);
    expect(screen.getAllByRole("link", { name: "Draft a proposal" })).toHaveLength(1);
  });
});
