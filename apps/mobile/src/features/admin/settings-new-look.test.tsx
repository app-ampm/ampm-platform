import type { ReactElement } from "react";

import type { DocumentAdminView } from "@ampm/core";

import { withTeamLook } from "@/navigation/team-look.fixtures";

import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import type * as SizedWindow from "../../test/sized-window";
import { openAt } from "../../test/sized-window";
import {
  SECOND_STAFF_USER_ID,
  STAFF_USER_ID,
  auditEventFixture,
  notificationFixture,
  notificationTemplatesConfig,
  ok,
  renderWithApi,
  rolesCatalogue,
  routedFetch,
  staffUserFixture,
} from "./admin.test-utils";
import { AuditLogScreen } from "./audit-log-screen";
import { DocumentsAdminScreen } from "./documents-admin-screen";
import { downloadCsv } from "./download-csv";
import { NotificationTemplatesScreen } from "./notification-templates-screen";
import { NotificationsLogScreen } from "./notifications-log-screen";
import { RolesScreen } from "./roles-screen";
import { StaffUsersScreen } from "./staff-users-screen";

/* People, Roles, History, Sent messages, All files and Message texts in the team's new look (D-366). Synthetic data. */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: mockPush, back: jest.fn() }),
}));
jest.mock("./download-csv", () => ({ downloadCsv: jest.fn(() => true) }));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.requireActual<typeof SizedWindow>("../../test/sized-window").useSizedWindow,
}));

const ME = withTeamLook({ roles: ["SA"] });
const FINANCE = withTeamLook({ roles: ["FA"] });

const FILE: DocumentAdminView = {
  id: "018f0000-0000-7000-8000-0000000e0001",
  title: "Lake Palace fact sheet",
  documentType: "fact_sheet",
  ownerType: "hotel",
  ownerId: "018f0000-0000-7000-8000-0000000e0009",
  mimeType: "application/pdf",
  sizeBytes: 2048,
  versionNumber: 2,
  visibility: "internal",
  createdAt: "2026-12-10T09:00:00Z",
  activeLinks: 1,
};

const PEOPLE = [
  staffUserFixture(),
  staffUserFixture({ id: SECOND_STAFF_USER_ID, name: "Imran Qureshi", status: "disabled" }),
  staffUserFixture({
    id: "018f0000-0000-7000-8000-0000000005a3",
    name: "Neha New",
    mfaEnabled: false,
  }),
];

/** Every page's answers, with the addresses asked for. */
async function renderPage(page: ReactElement, me = ME): Promise<readonly string[]> {
  const asked: string[] = [];
  const routes = routedFetch({
    "/me": () => ok(me),
    "/admin/staff-users": () => ok({ items: PEOPLE, nextCursor: null }),
    "/admin/roles/assignable": () => ok(rolesCatalogue()),
    "/admin/audit-events": () => ok({ items: [auditEventFixture()], nextCursor: null }),
    "/notifications": () =>
      ok({
        items: [
          notificationFixture(),
          notificationFixture({ id: "018f0000-0000-7000-8000-0000000008a2", status: "failed" }),
        ],
        nextCursor: null,
      }),
    "/documents-admin/documents": () => ok({ items: [FILE], nextCursor: null }),
    "/admin/configurations/notification.templates": () => ok(notificationTemplatesConfig()),
  });
  await renderWithApi(<InNewLook me={me}>{page}</InNewLook>, (input, init) => {
    asked.push(String(input));
    return routes(input, init);
  });
  return asked;
}

/** Presses one option of the pick that is open. */
const choose = async (name: string): Promise<void> => {
  await fireEvent.press(await screen.findByRole("radio", { name: new RegExp(`^${name}`) }));
};

beforeEach(() => {
  openAt(390);
  mockPush.mockClear();
  jest.mocked(downloadCsv).mockClear();
});

describe("the team on a phone", () => {
  it("says of each when they were here, or what is wrong with their account", async () => {
    await renderPage(<StaffUsersScreen />);
    const row = async (id: string) => within(await screen.findByTestId(`staff-user-row-${id}`));
    expect((await row(STAFF_USER_ID)).getByText(/^Last here: /)).toBeOnTheScreen();
    expect((await row(SECOND_STAFF_USER_ID)).getByText("Turned off")).toBeOnTheScreen();
    expect(screen.getByText("Sign-in code: not set up")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`staff-user-row-${STAFF_USER_ID}`));
    expect(mockPush).toHaveBeenCalled();
  });

  it("finds someone from the round button, and keeps the way to invite", async () => {
    await renderPage(<StaffUsersScreen />);
    expect(await screen.findByLabelText("Invite someone")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("staff-users-search-toggle"));
    await fireEvent.changeText(screen.getByTestId("staff-users-search"), "neha");
    await waitFor(() => expect(screen.queryByText("Imran Qureshi")).toBeNull());
    expect(screen.getByText("Neha New")).toBeOnTheScreen();
  });
});

describe("the roles", () => {
  it("are called what the menu calls them, and open from a row", async () => {
    await renderPage(<RolesScreen />);
    expect(screen.getByRole("header", { name: "Roles" })).toBeOnTheScreen();
    const [first] = rolesCatalogue();
    await fireEvent.press(await screen.findByTestId(`role-row-${first?.roleKey}`));
    expect(await screen.findByTestId("role-detail")).toBeOnTheScreen();
  });
});

describe("the history", () => {
  it("is one short row for each thing on a phone, and opens the whole record", async () => {
    await renderPage(<AuditLogScreen />);
    const row = await screen.findByTestId(`audit-row-${auditEventFixture().id}`);
    expect(within(row).getByText("Changed a colleague’s account")).toBeOnTheScreen();
    expect(within(row).getByText("Status")).toBeOnTheScreen();
    await fireEvent.press(row);
    expect(await screen.findByTestId("audit-event-detail")).toBeOnTheScreen();
  });

  it("is narrowed by three picks in one row at a desk", async () => {
    openAt(1440);
    const asked = await renderPage(<AuditLogScreen />);
    await fireEvent.press(await screen.findByTestId("audit-action"));
    await choose("Removed");
    await waitFor(() => expect(asked.some((url) => url.includes("action=delete"))).toBe(true));
    expect(screen.queryByTestId("audit-action-option-delete")).toBeNull();
    await fireEvent.press(screen.getByTestId("audit-person"));
    await choose("You");
    await waitFor(() => expect(asked.at(-1)).toContain(`actorUserId=${ME.principal.userId}`));
    expect(asked.at(-1)).toContain("action=delete");
    expect(screen.getByTestId("audit-range")).toBeOnTheScreen();
  });

  it("can be downloaded from a phone's round button", async () => {
    await renderPage(<AuditLogScreen />);
    expect(await screen.findByRole("button", { name: "Download" })).toBeOnTheScreen();
  });
});

describe("the sent messages on a phone", () => {
  it("say how each went, when, and whether it arrived", async () => {
    await renderPage(<NotificationsLogScreen />);
    const row = await screen.findByTestId(`notification-row-${notificationFixture().id}`);
    expect(within(row).getByText("Invite to a client")).toBeOnTheScreen();
    expect(within(row).getByText(/^Email\. /)).toBeOnTheScreen();
    expect(within(row).getByText("Arrived")).toBeOnTheScreen();
    expect(screen.getByText("Not sent")).toBeOnTheScreen();
    await fireEvent.press(row);
    expect(await screen.findByTestId("notification-detail")).toBeOnTheScreen();
  });
});

describe("all the files", () => {
  it("are short rows on a phone, with who can open each", async () => {
    await renderPage(<DocumentsAdminScreen />);
    expect(screen.getByRole("header", { name: "All files" })).toBeOnTheScreen();
    const row = within(await screen.findByTestId(`document-row-${FILE.id}`));
    expect(row.getByText("Lake Palace fact sheet")).toBeOnTheScreen();
    expect(row.getByText(/open to: only the team, links: 1 open$/)).toBeOnTheScreen();
  });

  it("are narrowed by picks beside the search", async () => {
    openAt(1440);
    const asked = await renderPage(<DocumentsAdminScreen />);
    await fireEvent.press(await screen.findByTestId("documents-visibility"));
    await choose("Guests");
    await waitFor(() => expect(asked.at(-1)).toContain("visibility=guest"));
    await fireEvent.changeText(screen.getByLabelText("Name of a file"), "lake");
    await waitFor(() => expect(asked.at(-1)).toContain("q=lake"));
    expect(asked.at(-1)).toContain("visibility=guest");
  });
});

describe("the words of the messages", () => {
  it("open beside the list at a desk, and are found by a word", async () => {
    openAt(1440);
    await renderPage(<NotificationTemplatesScreen />);
    expect(screen.getByRole("header", { name: "Message texts" })).toBeOnTheScreen();
    await fireEvent.press(await screen.findByTestId("template-row-staff.invite"));
    const panel = within(screen.getByTestId("notification-template-detail"));
    expect(panel.getByText("Your AMPM invitation")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Find a message"), "invite");
    await waitFor(() => expect(screen.queryByTestId("template-row-booking.reminder")).toBeNull());
    await fireEvent.changeText(screen.getByLabelText("Find a message"), "elephants");
    expect(await screen.findByText("No message like that")).toBeOnTheScreen();
  });

  it("are narrowed to one group, which says how many it has", async () => {
    openAt(1440);
    await renderPage(<NotificationTemplatesScreen />);
    await fireEvent.press(await screen.findByTestId("template-areas"));
    expect(await screen.findAllByText("One message")).not.toHaveLength(0);
    await choose("Signing in");
    await waitFor(() => expect(screen.queryByTestId("template-row-booking.reminder")).toBeNull());
    expect(screen.getByTestId("template-row-staff.invite")).toBeOnTheScreen();
  });

  it("open on a sheet on a phone, from which a Super Admin changes them", async () => {
    await renderPage(<NotificationTemplatesScreen />);
    await fireEvent.press(await screen.findByTestId("template-row-staff.invite"));
    await fireEvent.press(await screen.findByTestId("notification-template-edit-open"));
    expect(await screen.findByTestId("notification-template-edit")).toBeOnTheScreen();
  });

  it("are only read by Finance", async () => {
    openAt(1440);
    await renderPage(<NotificationTemplatesScreen />, FINANCE);
    expect(await screen.findByTestId("notification-template-detail")).toBeOnTheScreen();
    expect(screen.queryByTestId("notification-template-edit-open")).toBeNull();
  });
});
