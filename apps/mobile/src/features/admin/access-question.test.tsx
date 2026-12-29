import type { StaffUserView } from "@ampm/core";

import { fireEvent, screen, waitFor } from "../../test/render";
import {
  STAFF_USER_ID,
  failure,
  meFixture,
  ok,
  renderWithApi,
  rolesCatalogue,
  routedFetch,
  staffUserFixture,
} from "./admin.test-utils";
import { StaffUserDetailScreen } from "./staff-user-detail-screen";

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));
// AMPM's own sign-in, the one production runs: the local one of the other tests has no code.
jest.mock("./asks-for-code", () => ({ ASKS_FOR_CODE: true }));

const PERSON = `/admin/staff-users/${STAFF_USER_ID}`;
const ROLES = `/admin/users/${STAFF_USER_ID}/roles`;
const CODE = "authenticator-code";
const USED = "This code was used already. Wait for the next one";
const usedCode = () =>
  new Response(
    JSON.stringify({
      error: {
        code: "validation_failed",
        message: USED,
        details: [{ path: "code", message: USED }],
      },
    }),
    { status: 400, headers: { "content-type": "application/json" } },
  );

/** The person's page; what was sent to change them is kept in `sent`, and answered by `answers` in turn. */
async function openPerson(user: StaffUserView, answers: (() => Response)[] = []) {
  const sent: { path: string; body: unknown }[] = [];
  const change = (path: string) => (init?: RequestInit) => {
    if (!init?.method || init.method === "GET") return ok(user);
    sent.push({ path, body: init.body ? JSON.parse(String(init.body)) : undefined });
    return (answers.shift() ?? (() => ok(path === ROLES ? null : user)))();
  };
  const paths = [PERSON, `${PERSON}/status`, `${PERSON}/reset-authenticator`, ROLES];
  await renderWithApi(
    <StaffUserDetailScreen userId={STAFF_USER_ID} />,
    routedFetch({
      "/me": () => ok(meFixture()),
      "/admin/roles/assignable": () => ok(rolesCatalogue()),
      ...Object.fromEntries(paths.map((path) => [path, change(path)])),
    }),
  );
  return sent;
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = (testID: string, text: string) =>
  fireEvent.changeText(screen.getByTestId(testID), text);

describe("the authenticator code before a colleague is let in (D-447)", () => {
  it("goes along with a role, once it is whole", async () => {
    const sent = await openPerson(staffUserFixture());
    await press("role-finance");
    await press("give-role-confirm");
    expect(await screen.findByText("Six digits")).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await type(CODE, "123456");
    await press("give-role-confirm");
    expect(await screen.findByText("Finance / Accounts added")).toBeOnTheScreen();
    const [finance] = rolesCatalogue().filter(({ roleKey }) => roleKey === "finance");
    expect(sent).toEqual([{ path: ROLES, body: { roleId: finance?.id, code: "123456" } }]);
  });

  it("says in full what a Super Admin can do before making one", async () => {
    await openPerson(staffUserFixture({ roles: [] }));
    await press("role-super_admin");
    expect(await screen.findByText(/can open and change everything/)).toBeOnTheScreen();
    expect(screen.getByText("Give Eva Menon the Super Admin role?")).toBeOnTheScreen();
  });

  it("puts a refused code on its field and leaves the question open", async () => {
    await openPerson(staffUserFixture(), [usedCode]);
    await press("reset-authenticator");
    await waitFor(() => expect(screen.getByTestId(CODE)).toBeOnTheScreen());
    await type(CODE, "123456");
    await press("confirm-reset-confirm");
    expect(await screen.findByText(USED)).toBeOnTheScreen();
    expect(screen.getByTestId(CODE).props.value).toBe("");
    await type(CODE, "654321");
    await press("confirm-reset-confirm");
    expect(await screen.findByText("Sign-in reset, and a new invite sent")).toBeOnTheScreen();
  });

  it("closes the question and says why when it is refused for another reason", async () => {
    const changed = () => failure("conflict", 409, "This account has changed");
    const sent = await openPerson(staffUserFixture({ status: "disabled" }), [changed]);
    await press("enable-account");
    await waitFor(() => expect(screen.getByTestId(CODE)).toBeOnTheScreen());
    await type(CODE, "123456");
    await press("confirm-enable-confirm");
    expect(await screen.findByText("This account has changed")).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByTestId("confirm-enable-confirm")).toBeNull());
    expect(sent).toEqual([
      { path: `${PERSON}/status`, body: { status: "active", code: "123456" } },
    ]);
  });

  it("is asked for on the edit sheet once the email is another one, and not for a name", async () => {
    const sent = await openPerson(staffUserFixture());
    await press("edit-staff-open");
    await type("edit-staff-name", "Eva Rao");
    expect(screen.queryByTestId(CODE)).toBeNull();
    await type("edit-staff-email", "eva.rao@example.com");
    await type(CODE, "123456");
    await press("edit-staff-submit");
    expect(await screen.findByText("Details saved")).toBeOnTheScreen();
    const body = { name: "Eva Rao", email: "eva.rao@example.com", code: "123456" };
    expect(sent).toEqual([{ path: PERSON, body }]);
  });
});
