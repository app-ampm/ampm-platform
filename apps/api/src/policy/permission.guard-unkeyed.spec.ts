import { Reflector } from "@nestjs/core";
import { ExecutionContextHost } from "@nestjs/core/helpers/execution-context-host.js";
import { isAppError } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../common/logger.service.js";
import { requestContext, type RequestContext } from "../common/request-context.js";
import { CallerChecked, FAMILY, Public, SocketChecked } from "./decorators.js";
import { PermissionGuard } from "./permission.guard.js";
import type { Principal } from "./principal.types.js";

/** Routes that no permission key opens, as a controller declares them (D-456). */
class Routes {
  @Public()
  open(): void {}

  @CallerChecked("built from the caller alone")
  aboutThemselves(): void {}

  @CallerChecked("the wedding is looked for among the caller's own", FAMILY)
  familyPage(): void {}

  unmarked(): void {}
}

@SocketChecked()
class CheckedGateway {
  join(): void {}
}

class PlainGateway {
  join(): void {}
}

const principal = (type: Principal["type"]) => ({ type }) as Principal;

/** Runs the guard on one handler as `caller`: "allowed", or the status it was refused with. */
function run(
  caller: Principal | null,
  cls: new () => object,
  handler: () => void,
  type: "http" | "ws" = "http",
) {
  const logger = { info: vi.fn(), error: vi.fn() };
  const guard = new PermissionGuard(new Reflector(), logger as unknown as AppLogger);
  const context = new ExecutionContextHost([{ params: {} }, {}, () => undefined], cls, handler);
  context.setType(type);
  const store: RequestContext = {
    ...{ requestId: "req-1", ip: null, principal: caller, access: null },
  };
  const outcome = requestContext.run(store, () => {
    try {
      return guard.canActivate(context) ? "allowed" : "refused";
    } catch (error) {
      if (!isAppError(error)) throw error;
      return error.status;
    }
  });
  return { outcome, logger };
}

const onRoute = (caller: Principal | null, route: keyof Routes) =>
  run(caller, Routes, Routes.prototype[route]);

describe("PermissionGuard on a route without a key (D-456)", () => {
  it("refuses one that says nothing about who may call it, and tells the developer", () => {
    for (const type of ["staff", "client", "demo"] as const) {
      const { outcome, logger } = onRoute(principal(type), "unmarked");
      expect(outcome).toBe(404);
      const route = "Routes.unmarked";
      expect(logger.error).toHaveBeenCalledWith("permission.route_unmarked", { route });
    }
  });

  it("lets anybody in where it is public", () => {
    expect(onRoute(null, "open").outcome).toBe("allowed");
  });

  it("lets whoever is signed in through where the service checks them, and nobody else", () => {
    for (const type of ["staff", "client", "demo"] as const) {
      expect(onRoute(principal(type), "aboutThemselves").outcome).toBe("allowed");
    }
    expect(onRoute(principal("system"), "aboutThemselves").outcome).toBe(404);
    expect(onRoute(null, "aboutThemselves").outcome).toBe(401);
  });

  it("keeps a family's page to families, with a 404 for everybody else", () => {
    expect(onRoute(principal("client"), "familyPage").outcome).toBe("allowed");
    expect(onRoute(principal("demo"), "familyPage").outcome).toBe("allowed");
    expect(onRoute(principal("staff"), "familyPage").outcome).toBe(404);
  });

  it("lets a socket's event through where its gateway checked the caller, and no other", () => {
    const { join } = CheckedGateway.prototype;
    expect(run(null, CheckedGateway, join, "ws").outcome).toBe("allowed");
    expect(run(null, PlainGateway, PlainGateway.prototype.join, "ws").outcome).toBe(404);
    // The mark is for sockets: a request to such a class is refused like any other that says nothing.
    expect(run(principal("staff"), CheckedGateway, join).outcome).toBe(404);
  });
});
