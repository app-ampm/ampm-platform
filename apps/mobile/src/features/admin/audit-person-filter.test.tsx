import { fireEvent, screen, waitFor } from "../../test/render";
import {
  auditEventFixture,
  meFixture,
  ok,
  renderWithApi,
  staffUserFixture,
  STAFF_USER_ID,
  type FetchFn,
} from "./admin.test-utils";
import { AuditLogScreen } from "./audit-log-screen";
import { auditPersonOptions } from "./audit-log.format";

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));
jest.mock("./download-csv", () => ({ downloadCsv: jest.fn(() => true) }));

const CLIENT_ID = "018f0000-0000-7000-8000-0000000007b1";

/** The history of a client and the team's names; an answer narrowed to nobody's events is empty. */
function historyFetch(urls: string[], actorUserId: string = CLIENT_ID): FetchFn {
  return (input) => {
    const url = String(input);
    urls.push(url);
    if (url.includes("/admin/staff-users")) {
      return Promise.resolve(
        ok({ items: [staffUserFixture({ name: "Asha Rao" })], nextCursor: null }),
      );
    }
    if (url.endsWith("/me")) return Promise.resolve(ok(meFixture()));
    const asked = new URL(url).searchParams.get("actorUserId");
    const items =
      asked === null || asked === actorUserId ? [auditEventFixture({ actorUserId })] : [];
    return Promise.resolve(ok({ items, nextCursor: null }));
  };
}

const askedFor = (urls: string[], id: string): boolean =>
  urls.some((url) => url.includes("/admin/audit-events?") && url.includes(`actorUserId=${id}`));

describe("AuditLogScreen by person", () => {
  it("narrows to one colleague, says when they did nothing, and goes back to anyone", async () => {
    const urls: string[] = [];
    await renderWithApi(<AuditLogScreen />, historyFetch(urls));
    await screen.findByTestId("audit-table");
    expect(urls.some((url) => url.includes("actorUserId="))).toBe(false);
    await fireEvent.press(screen.getByTestId("audit-person"));
    await fireEvent.press(await screen.findByTestId(`audit-person-option-${STAFF_USER_ID}`));
    await waitFor(() => expect(askedFor(urls, STAFF_USER_ID)).toBe(true));
    expect(await screen.findByText("Nothing matches")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("audit-person"));
    await fireEvent.press(await screen.findByTestId("audit-person-option-anyone"));
    expect(await screen.findByTestId("audit-table")).toBeOnTheScreen();
  });

  it("follows a client from one line of the history to everything they did", async () => {
    const urls: string[] = [];
    await renderWithApi(<AuditLogScreen />, historyFetch(urls));
    await fireEvent.press(await screen.findByLabelText(/^Someone with an account: changed/));
    await fireEvent.press(await screen.findByText("See everything they did"));
    await waitFor(() => expect(askedFor(urls, CLIENT_ID)).toBe(true));
    expect(await screen.findByText("The person you picked")).toBeOnTheScreen();
  });
});

describe("auditPersonOptions", () => {
  const people = {
    me: "me",
    names: new Map([
      ["b", "Zoya Khan"],
      ["me", "Eva Menon"],
      ["a", "Asha Rao"],
    ]),
  };

  it("offers anyone, you, then the team by name", () => {
    expect(auditPersonOptions(people, null).map((option) => option.label)).toEqual([
      "Anyone",
      "You",
      "Asha Rao",
      "Zoya Khan",
    ]);
  });

  it("keeps someone picked from a line who is not on the team", () => {
    expect(auditPersonOptions(people, "gone")).toContainEqual({
      value: "gone",
      label: "The person you picked",
    });
    expect(auditPersonOptions(people, "a")).toHaveLength(4);
  });
});
