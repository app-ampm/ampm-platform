import { Injectable } from "@nestjs/common";

import { PrismaService } from "../db/prisma.service.js";
import type { Principal } from "./principal.types.js";

/** One of a wedding's family who may answer an approval. */
export interface WeddingApprover {
  readonly projectId: string;
  readonly userId: string;
  readonly name: string;
  /** Signs in already; one still invited can be written down for, and hears nothing yet. */
  readonly isActive: boolean;
}

/**
 * Whether this person decides for this wedding's family: one of its representatives, with `can_approve`
 * (permission-matrix §6). Seeing the wedding is not enough.
 *
 * @example
 * if (!approvesFor(principal, approval.projectId)) throw errors.forbidden();
 */
export function approvesFor(principal: Principal, projectId: string): boolean {
  if (principal.type !== "client") return false;
  return principal.memberships.some(
    (membership) =>
      membership.projectId === projectId &&
      membership.projectRole === "client_representative" &&
      membership.canApprove,
  );
}

/**
 * Who decides for a wedding's family (Q5). Memberships belong to the policy kernel, so a module that asks a
 * family for something finds its people here and never queries `project_members` itself.
 */
@Injectable()
export class WeddingApprovers {
  constructor(private readonly prisma: PrismaService) {}

  /** The people who may answer for each of these weddings, in the order they were added. */
  async of(projectIds: readonly string[]): Promise<WeddingApprover[]> {
    const rows = await this.prisma.projectMember.findMany({
      where: {
        projectId: { in: [...new Set(projectIds)] },
        projectRole: "client_representative",
        canApprove: true,
        status: { not: "removed" },
        deletedAt: null,
        user: { deletedAt: null },
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { projectId: true, userId: true, status: true, user: { select: { name: true } } },
    });
    return rows.map(({ user, status, ...row }) => ({
      ...row,
      name: user.name,
      isActive: status === "active",
    }));
  }
}
