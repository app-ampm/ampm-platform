import { describe, expect, it } from "vitest";

import { assignRoleRequest } from "./admin-roles";
import {
  staffSignInResetRequest,
  staffUserStatusRequest,
  staffUserUpdateRequest,
} from "./staff-users";

const CODE = "123456";

/** The authenticator code beside a change of a colleague's roles or sign-in (D-447). */
describe("the code in the requests about staff", () => {
  it("goes along with each change that asks for one, and only as six digits", () => {
    const roleId = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";
    expect(assignRoleRequest.parse({ roleId, code: CODE })).toEqual({ roleId, code: CODE });
    expect(assignRoleRequest.safeParse({ roleId, code: "12345" }).success).toBe(false);
    const status = { status: "active", code: CODE };
    expect(staffUserStatusRequest.parse(status)).toEqual(status);
    const email = { email: "eva@example.com", code: CODE };
    expect(staffUserUpdateRequest.parse(email)).toEqual(email);
  });

  it("is no change of its own", () => {
    expect(staffUserUpdateRequest.safeParse({ code: CODE }).success).toBe(false);
    expect(staffUserUpdateRequest.safeParse({ name: "Eva" }).success).toBe(true);
  });

  it("lets a reset without a body through, for the server to ask for the code by name", () => {
    expect(staffSignInResetRequest.parse(undefined)).toEqual({});
    expect(staffSignInResetRequest.parse({ code: CODE })).toEqual({ code: CODE });
  });
});
