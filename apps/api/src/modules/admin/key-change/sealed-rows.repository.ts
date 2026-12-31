import type { PrismaService } from "../../../db/prisma.service.js";
import type { StoredLink } from "../../guests/links/guest-link-secret.js";

/** How many rows are read at once: a guest list has thousands of links. */
const AT_A_TIME = 1_000;

/** One sealed value, and the row it stands on. */
export interface SealedRow {
  readonly id: string;
  readonly sealed: string;
}

/** How many unused recovery codes stand under a key, by its number. */
export interface CodesOfKey {
  readonly number: number;
  readonly codes: number;
}

/** A value AMPM keeps sealed for longer than a day: how those not sealed with the key in use are found and replaced. */
export interface SealedColumn {
  /** The rows whose value does not begin with this mark. */
  readonly without: (mark: string) => Promise<readonly SealedRow[]>;
  /**
   * Puts the value sealed anew in place of the old one; false when somebody changed it meanwhile. The row's `updated_at`
   * stays: nothing changed for anybody who reads it.
   */
  readonly replace: (row: SealedRow, sealed: string) => Promise<boolean>;
}

/** Queries on what the encryption key sealed or signed, wherever it stands (D-480). It never holds an opened value. */
export class SealedRowsRepository {
  constructor(
    private readonly prisma: Pick<
      PrismaService,
      "user" | "providerKeySet" | "userRecoveryCode" | "rsvpToken" | "$executeRaw"
    >,
  ) {}

  /** The authenticators of the staff's accounts, deleted ones too: an account may be opened again. */
  readonly authenticators: SealedColumn = {
    without: async (mark) => {
      const rows = await this.prisma.user.findMany({
        where: { totpSecretEnc: { not: null }, NOT: { totpSecretEnc: { startsWith: mark } } },
        select: { id: true, totpSecretEnc: true },
      });
      return rows.flatMap(({ id, totpSecretEnc: sealed }) => (sealed ? [{ id, sealed }] : []));
    },
    replace: async ({ id, sealed: old }, sealed) =>
      (await this.prisma.$executeRaw`
        UPDATE users SET totp_secret_enc = ${sealed}
        WHERE id = ${id}::uuid AND totp_secret_enc = ${old}`) === 1,
  };

  /** Those shown to somebody who has not typed their first code yet. */
  readonly enrolments: SealedColumn = {
    without: async (mark) => {
      const rows = await this.prisma.user.findMany({
        where: { totpPendingEnc: { not: null }, NOT: { totpPendingEnc: { startsWith: mark } } },
        select: { id: true, totpPendingEnc: true },
      });
      return rows.flatMap(({ id, totpPendingEnc: sealed }) => (sealed ? [{ id, sealed }] : []));
    },
    replace: async ({ id, sealed: old }, sealed) =>
      (await this.prisma.$executeRaw`
        UPDATE users SET totp_pending_enc = ${sealed}
        WHERE id = ${id}::uuid AND totp_pending_enc = ${old}`) === 1,
  };

  /** The providers' keys of the Developer page (D-436). */
  readonly providerKeys: SealedColumn = {
    without: (mark) =>
      this.prisma.providerKeySet.findMany({
        where: { NOT: { sealed: { startsWith: mark } } },
        select: { id: true, sealed: true },
      }),
    replace: async ({ id, sealed: old }, sealed) =>
      (await this.prisma.$executeRaw`
        UPDATE provider_key_sets SET sealed = ${sealed}
        WHERE id = ${id}::uuid AND sealed = ${old}`) === 1,
  };

  /** The recovery codes that can still be used, by the key they are hashed with, but for this one's. */
  async codesNotOf(number: number): Promise<readonly CodesOfKey[]> {
    const rows = await this.prisma.userRecoveryCode.groupBy({
      by: ["keyNumber"],
      where: { keyNumber: { not: number }, usedAt: null, user: { deletedAt: null } },
      _count: { _all: true },
      orderBy: { keyNumber: "asc" },
    });
    return rows.map(({ keyNumber, _count }) => ({ number: keyNumber, codes: _count._all }));
  }

  /** The guests' links that the team may still want to show or send, some at a time: not stopped, of a wedding to come. */
  async *links(today: Date): AsyncGenerator<readonly StoredLink[]> {
    let after: string | null = null;
    for (;;) {
      const rows: StoredLink[] = await this.prisma.rsvpToken.findMany({
        where: {
          revokedAt: null,
          deletedAt: null,
          project: { dateTo: { gte: today }, deletedAt: null },
          ...(after === null ? {} : { id: { gt: after } }),
        },
        orderBy: { id: "asc" },
        take: AT_A_TIME,
        select: { id: true, tokenHash: true },
      });
      if (rows.length > 0) yield rows;
      after = rows.at(-1)?.id ?? null;
      if (rows.length < AT_A_TIME) return;
    }
  }
}
