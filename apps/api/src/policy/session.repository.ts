import { Injectable } from "@nestjs/common";

import { PrismaService } from "../db/prisma.service.js";
import { Prisma } from "../generated/prisma/client.js";

export interface SessionRecord {
  readonly id: string;
  readonly userId: string;
  readonly tokenId: string;
  readonly idleTimeoutMinutes: number;
  readonly lastSeenAt: Date;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
}

export interface NewSession {
  readonly userId: string;
  readonly tokenId: string;
  readonly idleTimeoutMinutes: number;
  readonly lastSeenAt: Date;
  /** The access token's expiry: the row is kept until then, so a revoked token stays denied (A2). */
  readonly expiresAt: Date;
}

/** Whether this call inserted the row (`created`) or found one a concurrent request opened first. */
export interface OpenedSession {
  readonly created: boolean;
  readonly session: SessionRecord;
}

export abstract class SessionRepository {
  abstract findByTokenId(tokenId: string): Promise<SessionRecord | null>;
  /** Opens the session for a token, idempotently: a lost create race returns the winner's row. */
  abstract openSession(data: NewSession): Promise<OpenedSession>;
  abstract touchLastSeen(id: string, at: Date): Promise<void>;
  /**
   * Revokes the live session of one access token (sign-out); returns its id, or null if none was live.
   * The phone registered on it for pushes is forgotten with it (D-245), so it hears nothing more.
   */
  abstract revokeToken(tokenId: string, reason: string, at: Date): Promise<string | null>;
  /**
   * Revokes every live session of a user; returns the ids this call revoked, for the audit trail. Every
   * phone registered for their pushes is forgotten too (D-245), whatever session it was registered on.
   */
  abstract revokeAllForUser(userId: string, reason: string, at: Date): Promise<string[]>;
  /** Deletes sessions whose access token has expired (so re-presenting it fails at verify); returns the count. */
  abstract reap(): Promise<number>;
}

@Injectable()
export class PrismaSessionRepository extends SessionRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findByTokenId(tokenId: string): Promise<SessionRecord | null> {
    return this.prisma.session.findUnique({ where: { tokenId } });
  }

  async openSession(data: NewSession): Promise<OpenedSession> {
    try {
      const session = await this.prisma.session.create({ data });
      return { created: true, session };
    } catch (error) {
      // A concurrent first request for the same token won the insert on the unique `token_id`.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002")
        throw error;
      const session = await this.prisma.session.findUnique({ where: { tokenId: data.tokenId } });
      if (!session) throw error;
      return { created: false, session };
    }
  }

  async touchLastSeen(id: string, at: Date): Promise<void> {
    await this.prisma.session.update({ where: { id }, data: { lastSeenAt: at } });
  }

  async revokeToken(tokenId: string, reason: string, at: Date): Promise<string | null> {
    const session = await this.prisma.session.findUnique({
      where: { tokenId },
      select: { id: true, revokedAt: true },
    });
    if (!session || session.revokedAt) return null;
    await this.prisma.$transaction([
      this.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: at, revokedReason: reason },
      }),
      this.prisma.pushToken.deleteMany({ where: { sessionId: session.id } }),
    ]);
    return session.id;
  }

  async revokeAllForUser(userId: string, reason: string, at: Date): Promise<string[]> {
    await this.prisma.$transaction([
      this.prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: at, revokedReason: reason },
      }),
      this.prisma.pushToken.deleteMany({ where: { userId } }),
    ]);
    // Re-select exactly the rows this call revoked (its unique timestamp + reason), so the audited
    // set matches the revoked set even if a session was opened during the update.
    const revoked = await this.prisma.session.findMany({
      where: { userId, revokedAt: at, revokedReason: reason },
      select: { id: true },
    });
    return revoked.map((row) => row.id);
  }

  async reap(): Promise<number> {
    // Delete a row only once its access token has expired: before then the row must survive so that a
    // revoked or idle-expired session keeps being denied in session.service (useExisting); deleting it
    // earlier would let a still-valid token reopen a fresh live session (A2). After expiry the token can
    // no longer be presented (the identity adapter refuses an expired token before touch), so the row is
    // pure garbage. "now" is the database clock.
    return this.prisma.$executeRaw`DELETE FROM sessions WHERE expires_at < now()`;
  }
}
