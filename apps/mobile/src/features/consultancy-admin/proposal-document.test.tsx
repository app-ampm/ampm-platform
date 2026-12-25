import type { ReactNode } from "react";
import { useMe } from "@ampm/api-client";
import { Text } from "@ampm/ui";

import { screen } from "../../test/render";
import { hotelTeamMeFixture } from "./consultancy-admin.test-utils";
import { ok, pageOf, PROPOSAL_ID, proposalFixture, renderWithApi } from "./commercial.fixtures";
import { ProposalDocumentControls, StaffProposalThread } from "./proposal-document";

const COMMENTS = `GET /consultancy-admin/proposals/${PROPOSAL_ID}/comments`;
const ANSWER = {
  id: "018f0000-0000-7000-8000-0000000000d2",
  body: "Can the lawn take 150?",
  author: { name: "Ananya Sharma", side: "client" },
  createdAt: "2026-12-17T10:00:00.000Z",
};

/** Says when `/me` has answered: before that nobody has any rights, so "shows nothing" would prove nothing. */
function SignedIn({ children }: { readonly children: ReactNode }) {
  const me = useMe();
  return (
    <>
      {me.data ? <Text>Signed in</Text> : null}
      {children}
    </>
  );
}

describe("ProposalDocumentControls (CP-10, D-228)", () => {
  it("asks for the document on a draft and offers to attach it", async () => {
    await renderWithApi(<ProposalDocumentControls proposal={proposalFixture()} />, {
      "GET /me": () => ok(hotelTeamMeFixture()),
    });
    expect(
      await screen.findByText(
        "Attach the proposal document (PDF, JPEG or PNG) before you send it.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Attach document" })).toBeOnTheScreen();
  });

  it("asks a role that only reads proposals for nothing", async () => {
    await renderWithApi(
      <SignedIn>
        <ProposalDocumentControls proposal={proposalFixture()} />
      </SignedIn>,
      { "GET /me": () => ok({ ...hotelTeamMeFixture(), roles: ["FA"] }) },
    );
    expect(await screen.findByText("Signed in")).toBeOnTheScreen();
    expect(screen.queryByText(/Attach the proposal document/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Attach document" })).toBeNull();
  });

  it("opens a shared version's document but never replaces it", async () => {
    const shared = proposalFixture({
      status: "shared",
      documentId: "018f0000-0000-7000-8000-0000000000aa",
    });
    await renderWithApi(<ProposalDocumentControls proposal={shared} />, {});
    expect(screen.getByRole("button", { name: "Open the proposal document" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Replace document" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Attach document" })).toBeNull();
  });
});

describe("StaffProposalThread", () => {
  it("shows the Hotel team the client's comments on a shared version", async () => {
    await renderWithApi(<StaffProposalThread proposal={proposalFixture({ status: "shared" })} />, {
      "GET /me": () => ok(hotelTeamMeFixture()),
      [COMMENTS]: () => ok(pageOf([ANSWER])),
    });
    expect(await screen.findByText("Can the lawn take 150?")).toBeOnTheScreen();
    expect(screen.getByTestId("proposal-comment")).toBeOnTheScreen();
  });

  it("shows nothing to someone without the grant", async () => {
    const finance = { "GET /me": () => ok({ ...hotelTeamMeFixture(), roles: ["FA"] }) };
    const sent = await renderWithApi(
      <SignedIn>
        <StaffProposalThread proposal={proposalFixture({ status: "shared" })} />
      </SignedIn>,
      finance,
    );
    expect(await screen.findByText("Signed in")).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-thread")).toBeNull();
    expect(sent.some((request) => request.path.includes("/comments"))).toBe(false);
  });

  it("shows nothing on a draft, even to the Super Admin", async () => {
    await renderWithApi(
      <SignedIn>
        <StaffProposalThread proposal={proposalFixture({ status: "draft" })} />
      </SignedIn>,
      {},
    );
    expect(await screen.findByText("Signed in")).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-thread")).toBeNull();
  });
});
