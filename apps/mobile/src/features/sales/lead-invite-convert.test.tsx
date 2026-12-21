import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, within } from "../../test/render";
import { LeadDetailScreen } from "./lead-detail-screen";
import {
  convertResultFixture,
  LEAD_ID,
  failure,
  leadDetailFetch as detailFetch,
  leadFixture,
  ok,
  renderWithApi,
  type routedFetch,
  type FetchFn,
} from "./sales.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

const LEAD_PATH = `/crm/leads/${LEAD_ID}`;

type Routes = Parameters<typeof routedFetch>[0];

async function renderDetail(fetchImpl: FetchFn): Promise<void> {
  await renderWithApi(<LeadDetailScreen leadId={LEAD_ID} />, fetchImpl);
}

/** Opens the invitation from the header, the page's one gold action. */
async function openInvite(): Promise<void> {
  await fireEvent.press(await screen.findByTestId("lead-invite-open"));
}

/** Sends the invitation and waits for its toast; then dismisses it, so no timer outlives the test. */
async function inviteAndReadToast(title: string): Promise<void> {
  await fireEvent.press(await screen.findByTestId("lead-invite-send"));
  expect(await screen.findByText(title)).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText(uiCopy.dismiss));
}

describe("inviting a lead to subscribe", () => {
  it("names the email the invitation goes to before it is sent", async () => {
    await renderDetail(detailFetch(leadFixture()));
    await openInvite();
    const invite = within(await screen.findByTestId("lead-invite"));
    expect(
      invite.getByText("Creates the client account and invites rohit@example.com to sign in."),
    ).toBeOnTheScreen();
    expect(invite.getByRole("button", { name: "Create account and invite" })).toBeOnTheScreen();
  });

  it("converts the lead with its email as the primary contact", async () => {
    const bodies: unknown[] = [];
    const routes: Routes = {
      [`${LEAD_PATH}/convert`]: (init) => {
        bodies.push(JSON.parse(String(init?.body)));
        return ok(convertResultFixture(true));
      },
    };
    await renderDetail(detailFetch(leadFixture(), routes));
    await openInvite();
    await inviteAndReadToast("Client account created, invitation sent");
    expect(bodies).toEqual([
      { primaryContact: { email: "rohit@example.com", isDecisionMaker: true } },
    ]);
  });

  it("converts with the couple and their fathers, saying the client will be named after them", async () => {
    const bodies: unknown[] = [];
    const routes: Routes = {
      [`${LEAD_PATH}/convert`]: (init) => {
        bodies.push(JSON.parse(String(init?.body)));
        return ok(convertResultFixture(true));
      },
    };
    await renderDetail(detailFetch(leadFixture(), routes));
    await openInvite();
    await fireEvent.changeText(await screen.findByTestId("convert-bride-name"), "Priya");
    await fireEvent.changeText(screen.getByTestId("convert-bride-father"), "Rahul Sharma");
    await fireEvent.changeText(screen.getByTestId("convert-groom-name"), "Rohan");
    await fireEvent.changeText(screen.getByTestId("convert-groom-father"), "Vikram Malhotra");
    expect(screen.getByText("The client will be named Priya & Rohan.")).toBeOnTheScreen();
    await inviteAndReadToast("Client account created, invitation sent");
    expect(bodies).toEqual([
      {
        primaryContact: { email: "rohit@example.com", isDecisionMaker: true },
        brideName: "Priya",
        brideFatherName: "Rahul Sharma",
        groomName: "Rohan",
        groomFatherName: "Vikram Malhotra",
      },
    ]);
  });

  it("says when the invitation has not gone yet though the account exists", async () => {
    const routes: Routes = { [`${LEAD_PATH}/convert`]: () => ok(convertResultFixture(false)) };
    await renderDetail(detailFetch(leadFixture(), routes));
    await openInvite();
    await inviteAndReadToast("Client account created, invitation not sent yet");
  });

  it("says a refused invitation joined already or its email has an account", async () => {
    const routes: Routes = { [`${LEAD_PATH}/convert`]: () => failure("conflict", 409) };
    await renderDetail(detailFetch(leadFixture(), routes));
    await openInvite();
    await fireEvent.press(await screen.findByTestId("lead-invite-send"));
    expect(
      await screen.findByText("They joined already, or this email already has an AMPM account."),
    ).toBeOnTheScreen();
    expect(screen.getByText("Could not create the client account")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText(uiCopy.dismiss));
  });

  it("reports any other failure to invite, without guessing why", async () => {
    const routes: Routes = { [`${LEAD_PATH}/convert`]: () => failure("internal", 500) };
    await renderDetail(detailFetch(leadFixture(), routes));
    await openInvite();
    await fireEvent.press(await screen.findByTestId("lead-invite-send"));
    expect(await screen.findByText("Could not create the client account")).toBeOnTheScreen();
    expect(screen.queryByText(/already has an AMPM account/)).toBeNull();
    await fireEvent.press(screen.getByLabelText(uiCopy.dismiss));
  });
});
