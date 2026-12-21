import { uiCopy } from "@ampm/ui";

import { screen, waitFor } from "../../test/render";
import {
  ACCOUNT_ID,
  agreementFixture,
  ENQUIRY_ID,
  failure,
  ok,
  pageOf,
  pending,
  renderWithApi,
} from "./commercial.fixtures";
import { AgreementSection } from "./enquiry-agreements";

const AGREEMENTS = `GET /crm/service-agreements?hotelEnquiryId=${ENQUIRY_ID}`;

describe("AgreementSection", () => {
  function renderAgreements(answer: () => Response | Promise<Response>) {
    return renderWithApi(<AgreementSection enquiryId={ENQUIRY_ID} accountId={ACCOUNT_ID} />, {
      [AGREEMENTS]: answer,
    });
  }

  it("shows the service, its scope, the client fee and the next moves", async () => {
    await renderAgreements(() => ok(pageOf([agreementFixture()])));
    expect(await screen.findByText("Rate negotiation")).toBeOnTheScreen();
    expect(
      screen.getByText("Negotiate the room and venue rates and hold 60 rooms"),
    ).toBeOnTheScreen();
    expect(screen.getByText("₹25,000")).toBeOnTheScreen();
    expect(screen.getByText("Fee, fixed")).toBeOnTheScreen();
    expect(screen.getByText("Terms 2026-11")).toBeOnTheScreen();
    expect(screen.queryByText(uiCopy.internalPanel.label)).toBeNull();
  });

  it("says what creates the first agreement", async () => {
    await renderAgreements(() => ok(pageOf([])));
    expect(
      await screen.findByText("No agreement yet. Draft one when the client asks for a service."),
    ).toBeOnTheScreen();
    expect(await screen.findByRole("button", { name: "New agreement" })).toBeOnTheScreen();
  });

  it("shows the offline state when the network is down", async () => {
    await renderAgreements(() => Promise.reject(new TypeError("Network request failed")));
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });

  it("keeps its title over a placeholder while the agreements load", async () => {
    await renderAgreements(pending);
    expect(screen.getByTestId("agreements-loading")).toBeOnTheScreen();
    expect(screen.getByText("Service agreements")).toBeOnTheScreen();
  });

  it("is left out for a role without agreements", async () => {
    await renderAgreements(() => failure("forbidden", 403));
    await waitFor(() => expect(screen.queryByText("Service agreements")).toBeNull());
    expect(screen.queryByRole("button", { name: "New agreement" })).toBeNull();
  });
});
