import type { ReactElement } from "react";

import type { StaffRoleCode } from "@ampm/core";

import { renderAsStaff } from "@/test/as-staff";

import { screen, waitFor } from "../../test/render";
import { proposalFixture } from "./commercial.fixtures";
import {
  detailFixture,
  ENQUIRY_ID,
  page,
  routedFetch,
  workspaceRoutes,
  type Route,
} from "./consultancy-admin.test-utils";
import { EnquiryNextCard } from "./enquiry-next-card";
import { EnquiryRequest } from "./enquiry-request";
import { MilestonesSection } from "./milestones-section";
import { ProposalEditorScreen } from "./proposal-editor-screen";
import { VisitsSection } from "./visits-section";

jest.mock("expo-router", () => ({
  useIsFocused: () => true,
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
  }),
  usePreventRemove: () => () => undefined,
}));

const PROPOSALS = "GET /consultancy-admin/proposals";
const READERS = ["SM", "FA"] as const;

const show = (role: StaffRoleCode, ui: ReactElement, routes: Record<string, Route> = {}) =>
  renderAsStaff(role, ui, routedFetch({ ...workspaceRoutes(), ...routes }, []));
const request = <EnquiryRequest enquiry={detailFixture()} onOpenBooking={jest.fn()} />;
const nextCard = (enquiry = detailFixture()) => (
  <EnquiryNextCard enquiry={enquiry} callName="Ananya" onOpenBooking={jest.fn()} />
);
/** The proposals have arrived, whatever they are. */
const proposalsLoaded = async () => {
  await screen.findByTestId("enquiry-next-step");
  await waitFor(() => expect(screen.queryByTestId("proposals-loading")).toBeNull());
};

/** What a role that only reads enquiries finds on one: the same page, with nothing the server would refuse. */
describe.each(READERS)("an enquiry, read by %s", (role) => {
  it("offers no way to move it on or close it, and says whose the next step is", async () => {
    await show(role, nextCard());
    expect(await screen.findByText("Next, for the hotel team")).toBeOnTheScreen();
    expect(screen.queryByText("Move the enquiry to")).toBeNull();
    expect(screen.queryByRole("button", { name: "Awaiting hotel" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Close…" })).toBeNull();
  });

  it("offers no proposal to draft while there is none", async () => {
    await show(role, request, { [PROPOSALS]: () => page([]) });
    expect(await screen.findByText(/^None yet. The hotel team drafts it/)).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: "Draft a proposal" })).toBeNull();
  });

  it("is given nowhere to write on it", async () => {
    await show(role, request);
    await proposalsLoaded();
    expect(screen.queryByTestId("activity-entry-form")).toBeNull();
  });

  it.each(["draft", "shared", "revision_requested"] as const)(
    "reads a %s proposal without a button to edit, send or revise it",
    async (status) => {
      await show(role, request, { [PROPOSALS]: () => page([proposalFixture({ status })]) });
      await proposalsLoaded();
      expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
      expect(screen.queryByRole("button", { name: /^(Send|Revise)/ })).toBeNull();
      expect(screen.queryByRole("button", { name: "Attach document" })).toBeNull();
    },
  );

  it("is told that writing a proposal is the hotel team's, at the page's own address", async () => {
    await show(role, <ProposalEditorScreen enquiryId={ENQUIRY_ID} proposalId={undefined} />, {
      [PROPOSALS]: () => page([]),
    });
    expect(await screen.findByText("Proposals are the hotel team’s to write")).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-editor-loading")).toBeNull();
  });

  it("is asked for no visit and no milestone", async () => {
    const none = () => page([]);
    await show(
      role,
      <>
        <VisitsSection enquiryId={ENQUIRY_ID} />
        <MilestonesSection enquiryId={ENQUIRY_ID} />
      </>,
      {
        "GET /consultancy-admin/site-visits": none,
        "GET /consultancy-admin/booking-milestones": none,
      },
    );
    expect(await screen.findByText("No site visit yet.")).toBeOnTheScreen();
    expect(
      await screen.findByText(/^No milestone yet. The hotel team adds them/),
    ).toBeOnTheScreen();
  });
});

describe("an enquiry, read by a Super Admin who is not on the hotel team", () => {
  const panel = (status: "submitted" | "client_decision" | "confirmed" | "closed") =>
    nextCard(detailFixture({ status }));

  it("can close it, and is told the next step is the hotel team's", async () => {
    await show("SA", panel("submitted"));
    expect(await screen.findByText("Next, for the hotel team")).toBeOnTheScreen();
    expect(screen.queryByText("Move the enquiry to")).toBeNull();
    expect(screen.queryByRole("button", { name: "Awaiting hotel" })).toBeNull();
    expect(screen.getByRole("button", { name: "Close…" })).toBeOnTheScreen();
  });

  it("can confirm it once the client has decided", async () => {
    await show("SA", panel("client_decision"));
    expect(await screen.findByText("Move the enquiry to")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Confirmed" })).toBeOnTheScreen();
    expect(screen.queryByText("Next, for the hotel team")).toBeNull();
  });

  it.each(["confirmed", "closed"] as const)("reads a %s one as its own", async (status) => {
    await show("SA", panel(status));
    expect(await screen.findByTestId("enquiry-next-step")).toBeOnTheScreen();
    expect(screen.queryByText("Next, for the hotel team")).toBeNull();
  });
});

describe("an enquiry, worked by the project manager", () => {
  it("lets them correct and send a draft, but not start a new one", async () => {
    await show("PM", request, { [PROPOSALS]: () => page([proposalFixture()]) });
    expect(await screen.findByRole("link", { name: "Edit" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Send version/ })).toBeOnTheScreen();
  });

  it("offers them no new version of one already sent", async () => {
    await show("PM", request, { [PROPOSALS]: () => page([proposalFixture({ status: "shared" })]) });
    await proposalsLoaded();
    expect(screen.queryByRole("button", { name: /^Revise/ })).toBeNull();
  });
});
