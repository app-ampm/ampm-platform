import { WEDDING_REFUSALS } from "@ampm/core";
import { resolveClientEntitlements } from "@ampm/policy";
import { describe, expect, it, vi } from "vitest";

import { ClientWeddingGate } from "./client-wedding-gate.js";
import type { PrincipalRepository } from "./principal.repository.js";
import type { Principal } from "./principal.types.js";
import type { WeddingState } from "./wedding-state.js";

const NOW = new Date("2026-12-22T10:00:00.000Z");
const wedding = (
  status: WeddingState["status"],
  clientAccessUntil: Date | null = null,
): WeddingState => ({ status, clientAccessUntil, archivedAt: null });

/** A client whose own plan is this, on no wedding their entitlements know of. */
const client = (subscription: "active" | "expired"): Principal => ({
  type: "client",
  userId: "usr-1",
  name: "Rhea",
  email: null,
  phone: null,
  status: "active",
  lastLoginAt: null,
  memberships: [],
  entitlements: resolveClientEntitlements({
    isDemo: false,
    suspended: false,
    subscription,
    hotelAssistanceAgreement: false,
    project: "none",
  }),
});

function gate(...weddings: WeddingState[]) {
  const weddingStates = vi.fn(async () => weddings);
  const repository = { weddingStates } as unknown as PrincipalRepository;
  const asked = new ClientWeddingGate(repository);
  const write = (projectId: string | null, plan: "active" | "expired" = "active") =>
    asked.assertWritable(client(plan), "hotel_assistance", projectId, NOW);
  return { write, weddingStates };
}

describe("ClientWeddingGate (D-307)", () => {
  it("lets a family change what is on a wedding under way", async () => {
    const { write, weddingStates } = gate(wedding("planning"));
    await expect(write("wed-1")).resolves.toBeUndefined();
    expect(weddingStates).toHaveBeenCalledWith(["wed-1"]);
  });

  it("says why on one that is on hold, and on one that is closed, in the window or after it", async () => {
    const later = new Date(NOW.getTime() + 60_000);
    for (const [state, message] of [
      [wedding("on_hold"), WEDDING_REFUSALS.onHold],
      [wedding("closed", later), WEDDING_REFUSALS.closed],
      [wedding("closed"), WEDDING_REFUSALS.closed],
    ] as const) {
      const refusal = { code: "conflict", message };
      await expect(gate(state).write("wed-1")).rejects.toMatchObject(refusal);
      // Before their own access is asked about, which would only say that the page is not there.
      await expect(gate(state).write("wed-1", "expired")).rejects.toMatchObject(refusal);
    }
  });

  it("leaves the rest to their own access: a record on no wedding, and one on an open wedding", async () => {
    const { write, weddingStates } = gate(wedding("on_hold"));
    await expect(write(null)).resolves.toBeUndefined();
    await expect(write(null, "expired")).rejects.toMatchObject({ code: "not_found" });
    expect(weddingStates).not.toHaveBeenCalled();
    const open = gate(wedding("planning"));
    await expect(open.write("wed-1", "expired")).rejects.toMatchObject({ code: "not_found" });
  });
});
