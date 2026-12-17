import { errors } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { endsSocket, refusal } from "./chat-socket-state.js";

describe("a socket's refusals", () => {
  it("answer in the REST error codes, and hide anything unexpected", () => {
    expect(refusal(errors.notFound("No such conversation"))).toEqual({
      ok: false,
      error: { code: "not_found", message: "No such conversation" },
    });
    expect(refusal(new Error("database password in a message"))).toEqual({
      ok: false,
      error: { code: "internal", message: "Something went wrong" },
    });
  });

  it("end the socket only when its caller is no longer signed in", () => {
    expect(endsSocket(errors.unauthenticated())).toBe(true);
    expect(endsSocket(errors.forbidden())).toBe(false);
    expect(endsSocket(new Error("x"))).toBe(false);
  });
});
