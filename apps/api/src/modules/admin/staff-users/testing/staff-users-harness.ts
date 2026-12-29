import { vi, type Mock } from "vitest";

import type { AppLogger } from "../../../../common/logger.service.js";
import type { AuditService } from "../../../../policy/audit.service.js";
import type { PrismaService } from "../../../../db/prisma.service.js";
import type { Env } from "../../../../env.js";
import type { AuthTokenService } from "../../../../identity/auth-token.service.js";
import type { SessionService } from "../../../../policy/session.service.js";
import type { NoticeSender } from "../../notification/notice-sender.js";
import type { NotificationService } from "../../notification/notification.service.js";
import { accessChanges } from "../../testing/access-changes-fake.js";
import { StaffInviteSender } from "../staff-invite.sender.js";
import { StaffUsersRepository, type StaffUserRow } from "../staff-users.repository.js";
import { StaffUsersService } from "../staff-users.service.js";

/* What the staff-user service's specs share: a repository in memory and its collaborators as spies.
 * Test-only: the build leaves `testing/` folders out. */

export class FakeRepository extends StaffUsersRepository {
  constructor(
    private readonly users: Record<string, StaffUserRow> = {},
    private readonly emailTaken = false,
  ) {
    super();
  }
  create = vi.fn(async () => ({ id: "user-new" }));
  update = vi.fn(async () => undefined);
  setStatus = vi.fn(async () => undefined);
  softDelete = vi.fn(async () => undefined);
  findById = vi.fn(async (id: string) => this.users[id] ?? null);
  list = vi.fn(async () => ({
    rows: Object.values(this.users),
    nextCursor: null as string | null,
  }));
  emailExists = vi.fn(async () => this.emailTaken);
  isActivated = vi.fn(async () => true);
}

/** The service with what a spec watches of its collaborators. */
interface Harness {
  readonly service: StaffUsersService;
  readonly record: Mock;
  readonly revokeAllForUser: Mock;
  readonly issueInvite: Mock;
  readonly retireSignInTokens: Mock;
  readonly queue: Mock;
  readonly warn: Mock;
  readonly userCount: Mock;
  readonly undelivered: Mock;
  readonly access: ReturnType<typeof accessChanges>;
}

const env = { WEB_APP_URL: "https://app.example" } as unknown as Env;

export function harness(repo: FakeRepository): Harness {
  // Default: one other active Super Admin exists, so the last-SA guard never blocks unless a test says so.
  const userCount = vi.fn(async () => 1);
  const prisma = {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({}),
    user: { count: userCount },
  } as unknown as PrismaService;
  const record = vi.fn(async () => undefined);
  const revokeAllForUser = vi.fn(async () => undefined);
  const issueInvite = vi.fn(async () => "raw-invite-token");
  const queue = vi.fn(async () => ({ suppressed: false, notificationId: "n1" }));
  const audit = { record } as unknown as AuditService;
  const sessions = { revokeAllForUser } as unknown as SessionService;
  const retireSignInTokens = vi.fn(async () => undefined);
  const tokens = { issueStaffInvite: issueInvite, retireSignInTokens };
  const undelivered = vi.fn(async () => new Set<string>());
  const notifications = { queue } as unknown as NotificationService;
  const notices = { undelivered } as unknown as NoticeSender;
  const access = accessChanges();
  const warn = vi.fn();
  const logger = { warn, info: vi.fn(), error: vi.fn(), debug: vi.fn() } as unknown as AppLogger;
  return {
    service: new StaffUsersService(
      repo,
      prisma,
      audit,
      sessions,
      tokens as unknown as AuthTokenService,
      notifications,
      new StaffInviteSender(notifications, notices, logger, env),
      access.changes,
      logger,
    ),
    record,
    revokeAllForUser,
    issueInvite,
    retireSignInTokens,
    queue,
    warn,
    userCount,
    undelivered,
    access,
  };
}

export function row(id: string, status: StaffUserRow["status"]): StaffUserRow {
  return {
    id,
    name: "Dev Staff",
    email: `${id}@example.com`,
    phone: null,
    status,
    mfaEnabled: false,
    lastLoginAt: null,
    createdAt: new Date("2026-10-28T10:00:00.000Z"),
    roleKeys: [],
    roleNames: [],
  };
}
