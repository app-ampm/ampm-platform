import type { StaffUserView } from "@ampm/core";

import { fireEvent, screen, waitFor } from "../../test/render";
import {
  STAFF_USER_ID,
  failure,
  meFixture,
  ok,
  renderWithApi,
  routedFetch,
  staffUserFixture,
} from "./admin.test-utils";
import { StaffUserDetailScreen } from "./staff-user-detail-screen";

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

const PERSON = `/admin/staff-users/${STAFF_USER_ID}`;

/** Opens the edit sheet of the person; what was sent to save is kept in `sent`. */
async function openEdit(
  user: StaffUserView,
  { refuse, me = meFixture() }: { refuse?: Response; me?: ReturnType<typeof meFixture> } = {},
): Promise<unknown[]> {
  const sent: unknown[] = [];
  let current = user;
  await renderWithApi(
    <StaffUserDetailScreen userId={STAFF_USER_ID} />,
    routedFetch({
      "/me": () => ok(me),
      [PERSON]: (init) => {
        if (init?.method !== "PATCH") return ok(current);
        const body = JSON.parse(String(init.body));
        sent.push(body);
        if (refuse) return refuse;
        current = { ...current, ...body };
        return ok(current);
      },
    }),
  );
  await fireEvent.press(await screen.findByTestId("edit-staff-open"));
  return sent;
}

describe("EditStaffSheet", () => {
  it("saves only what changed, and an emptied phone clears it", async () => {
    const sent = await openEdit(staffUserFixture());
    await fireEvent.changeText(screen.getByTestId("edit-staff-name"), " Eva Menon Rao ");
    await fireEvent.changeText(screen.getByTestId("edit-staff-phone"), "");
    await fireEvent.press(screen.getByTestId("edit-staff-submit"));
    expect(await screen.findByText("Details saved")).toBeOnTheScreen();
    expect(sent).toEqual([{ name: "Eva Menon Rao", phone: null }]);
    expect(await screen.findByRole("header", { name: "Eva Menon Rao" })).toBeOnTheScreen();
  });

  it("closes without asking the server when nothing changed", async () => {
    const sent = await openEdit(staffUserFixture());
    await fireEvent.press(screen.getByTestId("edit-staff-submit"));
    await waitFor(() => expect(screen.queryByTestId("edit-staff-name")).toBeNull());
    expect(sent).toEqual([]);
  });

  it("says what a new email does: a sign-out for someone who signs in", async () => {
    await openEdit(staffUserFixture());
    expect(screen.getByText(/Changing it signs them out everywhere/)).toBeOnTheScreen();
  });

  it("says it signs you out when the person is you", async () => {
    const me = meFixture();
    await openEdit(staffUserFixture(), {
      me: { ...me, principal: { ...me.principal, userId: STAFF_USER_ID } },
    });
    expect(
      screen.getByText("You sign in with this. Changing it signs you out everywhere."),
    ).toBeOnTheScreen();
  });

  it("sends an invited person's invite again, to the corrected address", async () => {
    const sent = await openEdit(staffUserFixture({ status: "invited", mfaEnabled: false }));
    expect(
      screen.getByText("Changing it sends their invite again, to the new address."),
    ).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("edit-staff-email"), "eva.menon@example.com");
    await fireEvent.press(screen.getByTestId("edit-staff-submit"));
    expect(
      await screen.findByText("Saved, and invite sent to eva.menon@example.com"),
    ).toBeOnTheScreen();
    expect(sent).toEqual([{ email: "eva.menon@example.com" }]);
  });

  it("refuses an empty name and an address that can't work before asking the server", async () => {
    const sent = await openEdit(staffUserFixture());
    await fireEvent.changeText(screen.getByTestId("edit-staff-name"), " ");
    await fireEvent.changeText(screen.getByTestId("edit-staff-email"), "eva@example");
    await fireEvent.press(screen.getByTestId("edit-staff-submit"));
    expect(await screen.findByText("Enter their name")).toBeOnTheScreen();
    expect(screen.getByText("Enter an email address that works")).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  it("names an email someone already uses, and keeps what was typed", async () => {
    await openEdit(staffUserFixture(), { refuse: failure("conflict", 409) });
    await fireEvent.changeText(screen.getByTestId("edit-staff-email"), "imran@example.com");
    await fireEvent.press(screen.getByTestId("edit-staff-submit"));
    expect(await screen.findByText("Someone already uses that email")).toBeOnTheScreen();
    expect(screen.getByTestId("edit-staff-email").props.value).toBe("imran@example.com");
  });
});
