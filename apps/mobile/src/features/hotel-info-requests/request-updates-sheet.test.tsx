import { HOTEL_INFO_REQUEST_BULK_MAX } from "@ampm/core";

import { fireEvent, screen, waitFor } from "../../test/render";
import { hotelStaffViewFixture } from "../hotels-admin/hotels-admin.test-utils";
import { bulkLineText, bulkSummaryText, chosenText, hotelsMatching } from "./bulk-refresh.format";
import { ISSUED_URL, ok, renderWithApi, routedFetch } from "./info-requests.test-utils";
import { RequestUpdatesSheet } from "./request-updates-sheet";

/*
 * "Request updates" from the Hotels list (Slice 14, D-201): choose hotels by search, send, then each
 * hotel's line: its link shown once with Copy, or why it was skipped. Synthetic data only.
 */

const LAKE = hotelStaffViewFixture({
  id: "018f0000-0000-7000-8000-0000000d1001",
  name: "Lake Palace",
});
const FORT = hotelStaffViewFixture({
  id: "018f0000-0000-7000-8000-0000000d1002",
  name: "Fort Rajwada",
});

describe("bulk refresh words", () => {
  it("finds hotels by name, counts the chosen against the cap, and says each line", () => {
    expect(hotelsMatching([LAKE, FORT], " lake ")).toEqual([LAKE]);
    expect(hotelsMatching([LAKE, FORT], "")).toEqual([LAKE, FORT]);
    expect(chosenText(3)).toBe(`3 of ${HOTEL_INFO_REQUEST_BULK_MAX} chosen`);
    const skipped = {
      hotelId: FORT.id,
      hotelName: FORT.name,
      outcome: "skipped",
      reason: "live_request",
      reference: "HIR-2026-0007",
    } as const;
    expect(bulkLineText(skipped)).toBe("Skipped: it already has a live request (HIR-2026-0007)");
    expect(bulkSummaryText([skipped])).toBe("0 requests created, 1 skipped");
  });
});

describe("RequestUpdatesSheet", () => {
  it("sends the hotels chosen, then shows each link once or why a hotel was skipped", async () => {
    const posted: unknown[] = [];
    const items = [
      {
        hotelId: LAKE.id,
        hotelName: LAKE.name,
        outcome: "created",
        requestId: "018f0000-0000-7000-8000-0000000c2009",
        reference: "HIR-2026-0010",
        link: { url: ISSUED_URL, expiresAt: "2027-01-15T10:00:00.000Z" },
        email: "queued",
        hasRecipient: true,
      },
      {
        hotelId: FORT.id,
        hotelName: FORT.name,
        outcome: "skipped",
        reason: "live_request",
        reference: "HIR-2026-0007",
      },
    ];
    await renderWithApi(
      <RequestUpdatesSheet open hotels={[LAKE, FORT]} onClose={jest.fn()} />,
      routedFetch({
        "/hotels-admin/hotel-form-mode": () => ok({ mode: "on" }),
        "/hotels-admin/info-requests/bulk": (init) => {
          posted.push(JSON.parse(String(init?.body)));
          return ok({ items });
        },
      }),
    );
    expect(screen.getByTestId("request-updates-submit")).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId("request-updates-search"), "palace");
    expect(screen.queryByTestId(`request-updates-hotel-${FORT.id}`)).toBeNull();
    await fireEvent.press(screen.getByTestId(`request-updates-hotel-${LAKE.id}`));
    await fireEvent.changeText(screen.getByTestId("request-updates-search"), "");
    await fireEvent.press(screen.getByTestId(`request-updates-hotel-${FORT.id}`));
    await fireEvent.press(screen.getByTestId("request-updates-email-it"));
    expect(screen.getByText(chosenText(2))).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Send 2 requests" }));
    await waitFor(() => expect(posted).toEqual([{ hotelIds: [LAKE.id, FORT.id], emailIt: true }]));
    expect(await screen.findByText("1 request created, 1 skipped")).toBeOnTheScreen();
    expect(screen.getByText(ISSUED_URL)).toBeOnTheScreen();
    expect(screen.getByText(/Emailed to the hotel's last recipient/)).toBeOnTheScreen();
    expect(
      screen.getByText("Skipped: it already has a live request (HIR-2026-0007)"),
    ).toBeOnTheScreen();
  });
});
