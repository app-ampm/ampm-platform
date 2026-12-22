import { Injectable } from "@nestjs/common";
import { errors, type ClientWeddingList } from "@ampm/core";

import { entitlementGate } from "../../policy/entitlement-gate.js";
import type { Principal } from "../../policy/principal.types.js";
import { weddingAccess } from "../../policy/wedding-state.js";
import { WeddingProjectsRepository } from "./wedding-projects.repository.js";
import { toClientWeddingView } from "./wedding-projects.view.js";

/**
 * A family's own weddings (D-307): those they represent and may still read, where each stands, and what AMPM
 * left them while one is on hold. Gated on the wedding workspace, so anyone else gets the 404 of a page that
 * is not there. The rest of the wedding joins it in slice 1h (CP-20, CP-21).
 */
@Injectable()
export class ClientWeddingsService {
  constructor(private readonly weddings: WeddingProjectsRepository) {}

  async list(principal: Principal, now: Date = new Date()): Promise<ClientWeddingList> {
    entitlementGate(principal, "wedding_workspace", false);
    const rows = await this.weddings.forClient(principal);
    const readable = rows.filter((row) => weddingAccess(row, now) !== "archived");
    return { items: readable.map(toClientWeddingView) };
  }

  /** Refuses (404) a wedding that is not the caller's, or that they may no longer read. */
  async requireOwn(principal: Principal, projectId: string): Promise<void> {
    const { items } = await this.list(principal);
    if (!items.some(({ id }) => id === projectId)) throw errors.notFound();
  }
}
