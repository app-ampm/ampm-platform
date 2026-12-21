import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { StaffUserDetailScreen } from "./staff-user-detail-screen";
import {
  STAFF_USER_ID,
  failure,
  ok,
  renderWithApi,
  rolesCatalogue,
  routedFetch,
  staffUserFixture,
  type FetchFn,
} from "./admin.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const detailFetch = (fetchImpl?: FetchFn): FetchFn =>
  fetchImpl ??
  routedFetch({ [`/admin/staff-users/${STAFF_USER_ID}`]: () => ok(staffUserFixture()) });

async function renderDetail(fetchImpl?: FetchFn): Promise<void> {
  await renderWithApi(<StaffUserDetailScreen userId={STAFF_USER_ID} />, detailFetch(fetchImpl));
}

beforeEach(() => {
  setToday("2026-12-21T06:30:00.000Z");
  mockWindow.width = 390;
});

describe("StaffUserDetailScreen", () => {
  it("shows a skeleton while the record loads", async () => {
    await renderDetail(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("staff-user-loading")).toBeOnTheScreen();
  });

  it("shows the person: name, state, roles, contact, last visit and sign-in code", async () => {
    await renderDetail();
    expect(await screen.findByText("Eva Menon")).toBeOnTheScreen();
    const card = within(screen.getByTestId("staff-user-card"));
    expect(card.getByText("About them")).toBeOnTheScreen();
    expect(card.getByText("eva@example.com")).toBeOnTheScreen();
    expect(card.getByText("+919900000000")).toBeOnTheScreen();
    expect(card.getByText("2 Nov, 14:00")).toBeOnTheScreen();
    expect(card.getByText("Yes")).toBeOnTheScreen();
    expect(card.getByText("1 Oct 2026")).toBeOnTheScreen();
    const header = within(screen.getByTestId("staff-user-header"));
    expect(header.getByText("Super Admin")).toBeOnTheScreen();
    expect(header.getByText("Active")).toBeOnTheScreen();
  });

  it("says when nobody has that page", async () => {
    await renderDetail(
      routedFetch({ [`/admin/staff-users/${STAFF_USER_ID}`]: () => failure("not_found", 404) }),
    );
    expect(await screen.findByText("We can’t find this person")).toBeOnTheScreen();
  });

  it("asks to sign in again once the session has ended", async () => {
    await renderDetail(
      routedFetch({
        [`/admin/staff-users/${STAFF_USER_ID}`]: () => failure("unauthenticated", 401),
      }),
    );
    expect(await screen.findByText("Sign in to see this person")).toBeOnTheScreen();
  });
});

describe("StaffUserDetailScreen sign-in", () => {
  it("offers turning off and resetting for an active account, and turns it off after asking", async () => {
    await renderDetail(
      routedFetch({
        [`/admin/staff-users/${STAFF_USER_ID}`]: () => ok(staffUserFixture()),
        [`/admin/staff-users/${STAFF_USER_ID}/status`]: () =>
          ok(staffUserFixture({ status: "disabled" })),
      }),
    );
    expect(await screen.findByTestId("reset-authenticator")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("disable-account"));
    await fireEvent.press(await screen.findByTestId("confirm-disable-confirm"));
    expect(await screen.findByText("Account turned off")).toBeOnTheScreen();
  });

  it("offers turning an account back on", async () => {
    await renderDetail(
      routedFetch({
        [`/admin/staff-users/${STAFF_USER_ID}`]: () => ok(staffUserFixture({ status: "disabled" })),
      }),
    );
    expect(await screen.findByTestId("enable-account")).toBeOnTheScreen();
  });

  it("offers sending the invite again while they have not signed in", async () => {
    await renderDetail(
      routedFetch({
        [`/admin/staff-users/${STAFF_USER_ID}`]: () => ok(staffUserFixture({ status: "invited" })),
      }),
    );
    expect(await screen.findByTestId("resend-invite")).toBeOnTheScreen();
  });
});

describe("StaffUserDetailScreen roles", () => {
  it("lists the roles catalogue and assigns one the user lacks", async () => {
    await renderDetail(
      routedFetch({
        [`/admin/staff-users/${STAFF_USER_ID}`]: () => ok(staffUserFixture()),
        "/admin/roles/assignable": () => ok(rolesCatalogue()),
        [`/admin/users/${STAFF_USER_ID}/roles`]: () => ok(null),
      }),
    );
    expect(await screen.findByTestId("role-super_admin")).toBeOnTheScreen();
    expect(screen.getByTestId("role-finance")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("role-finance"));
    expect(await screen.findByText("Finance / Accounts added")).toBeOnTheScreen();
    // Let the checklist settle once the save is done, so no update lands after the test.
    await waitFor(() => expect(screen.getByTestId("role-finance")).toBeEnabled());
  });
});
