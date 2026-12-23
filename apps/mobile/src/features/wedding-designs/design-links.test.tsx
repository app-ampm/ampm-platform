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
import { WITH_FAMILY } from "./wedding-designs.test-utils";

/* The ways to a design from what the family was asked (TW-43, D-336). */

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
  recordType: "design_version",
  title: WITH_FAMILY.title,
  amount: null,
  opens: { entityType: "design_item", entityId: WITH_FAMILY.id },
  answers: [answered({ decision: "revision_requested", comment: "Can the canopy be ivory?" })],
};
const page = <WeddingScreen projectId={WEDDING_ID} section="approvals" />;

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

it("opens the design, there and where they asked for changes", async () => {
  const designPage = {
    pathname: "/weddings/[projectId]/designs/[designId]",
    params: { projectId: WEDDING_ID, designId: WITH_FAMILY.id },
  };
  await renderWithApi(page, trackerApi(priyasMe(), [ASKED]).fetch);
  const changes = within(await screen.findByTestId("changes-asked"));
  expect(changes.getByText("“Can the canopy be ivory?”")).toBeOnTheScreen();
  await fireEvent.press(changes.getByRole("link", { name: "Add version 2" }));
  await fireEvent.press(within(screen.getByTestId("approvals-table")).getByText(WITH_FAMILY.title));
  const open = await screen.findByTestId("approval-open-record");
  expect(open).toHaveTextContent("Open the design");
  await fireEvent.press(open);
  expect(mockPush.mock.calls).toEqual([[designPage], [designPage]]);
});
