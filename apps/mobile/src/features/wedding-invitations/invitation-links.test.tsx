import type { StaffApproval } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import {
  answered,
  trackerApi,
  VENDOR_PRICE,
} from "../wedding-approvals/wedding-approvals.test-utils";
import { WeddingScreen } from "../weddings/wedding-screen";
import { priyasMe, renderWithApi, TODAY, WEDDING_ID } from "../weddings/weddings.test-utils";
import { invitationsApi, WITH_FAMILY } from "./wedding-invitations.test-utils";

/* The ways to an invitation: its tab, and what the family was asked (TW-43, D-338). */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

const ASKED: StaffApproval = {
  ...VENDOR_PRICE,
  recordType: "invitation_version",
  title: WITH_FAMILY.title,
  amount: null,
  opens: { entityType: "invitation", entityId: WITH_FAMILY.id },
  answers: [answered({ decision: "revision_requested", comment: "Lakshmi has a k" })],
};

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

it("has a tab of its own on the wedding", async () => {
  const page = <WeddingScreen projectId={WEDDING_ID} section="invitations" />;
  await renderWithApi(page, invitationsApi(priyasMe()).fetch);
  expect(await screen.findByTestId("wedding-invitations")).toBeOnTheScreen();
  expect(screen.getByRole("tab", { name: "Invitations" })).toBeSelected();
});

it("opens from what was asked, there and where they asked for changes", async () => {
  const invitationPage = {
    pathname: "/weddings/[projectId]/invitations/[invitationId]",
    params: { projectId: WEDDING_ID, invitationId: WITH_FAMILY.id },
  };
  const page = <WeddingScreen projectId={WEDDING_ID} section="approvals" />;
  await renderWithApi(page, trackerApi(priyasMe(), [ASKED]).fetch);
  const changes = within(await screen.findByTestId("changes-asked"));
  await fireEvent.press(changes.getByRole("link", { name: "Add version 2" }));
  await fireEvent.press(within(screen.getByTestId("approvals-table")).getByText(WITH_FAMILY.title));
  const open = await screen.findByTestId("approval-open-record");
  expect(open).toHaveTextContent("Open the invitation");
  await fireEvent.press(open);
  expect(mockPush.mock.calls).toEqual([[invitationPage], [invitationPage]]);
});
