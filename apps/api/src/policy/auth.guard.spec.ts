import type { ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { describe, expect, it } from "vitest";

import type { IdentityAdapter } from "../identity/identity.types.js";
import { AuthGuard } from "./auth.guard.js";
import { SocketChecked } from "./decorators.js";
import type { PrincipalService } from "./principal.service.js";
import type { SessionService } from "./session.service.js";

@SocketChecked()
class CheckedGateway {
  handle(): void {}
}

class UncheckedGateway {
  handle(): void {}
}

/** A socket event of a gateway class: no HTTP request, no bearer header. */
function socketEvent(gateway: new () => { handle(): void }): ExecutionContext {
  const context: Partial<ExecutionContext> = {
    getType: <T extends string>() => "ws" as T,
    getHandler: () => gateway.prototype.handle,
    getClass: <T>() => gateway as T,
  };
  return context as ExecutionContext;
}

const refuseAll: IdentityAdapter = {
  verifyAccessToken: () =>
    Promise.reject(new Error("socket events never reach the identity check")),
};
const guard = new AuthGuard(
  new Reflector(),
  refuseAll,
  {} as PrincipalService,
  {} as SessionService,
);

describe("AuthGuard on socket events (D-221)", () => {
  it("lets through the events of a gateway that checks its own callers", async () => {
    await expect(guard.canActivate(socketEvent(CheckedGateway))).resolves.toBe(true);
  });

  it("refuses every event of a gateway that does not", async () => {
    await expect(guard.canActivate(socketEvent(UncheckedGateway))).rejects.toMatchObject({
      code: "unauthenticated",
    });
  });
});
