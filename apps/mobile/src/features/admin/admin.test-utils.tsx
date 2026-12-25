import {
  CONFIG_REGISTRY,
  type AuditEventView,
  type CapabilityView,
  type ConfigKey,
  type ConfigListView,
  type ConfigView,
  type MeResponse,
  type NotificationView,
  type RoleView,
  type StaffUserView,
} from "@ampm/core";

export { failure, ok, renderWithApi, routedFetch, type FetchFn } from "../../test/api";

/*
 * Test helpers for the admin console screens: a staff user in the exact shape `GET /admin/staff-users`
 * returns and a fetch that answers by path. The render under the API and the envelopes are the app's
 * (src/test/api). Imported by tests only.
 */

export const STAFF_USER_ID = "018f0000-0000-7000-8000-0000000005a1";
export const SECOND_STAFF_USER_ID = "018f0000-0000-7000-8000-0000000005a2";
const CREATED_AT = "2026-10-01T09:00:00Z";

/** A moment in November 2026 on the machine's own clock, so a page says the same time in any zone. */
const inNovember = (day: number, hour: number, second = 0): string =>
  new Date(2026, 10, day, hour, 0, second).toISOString();

/** An active Super Admin with an authenticator enrolled; override for the other states. */
export function staffUserFixture(overrides: Partial<StaffUserView> = {}): StaffUserView {
  return {
    id: STAFF_USER_ID,
    name: "Eva Menon",
    email: "eva@example.com",
    phone: "+919900000000",
    status: "active",
    mfaEnabled: true,
    lastLoginAt: inNovember(2, 14),
    roles: ["super_admin"],
    // Empty, as from an API older than the field: the directory then names system roles from the codes.
    roleNames: [],
    createdAt: CREATED_AT,
    inviteFailed: false,
    ...overrides,
  };
}

const SA_ROLE_ID = "018f0000-0000-7000-8000-0000000006a1";
const FINANCE_ROLE_ID = "018f0000-0000-7000-8000-0000000006a2";

/** The roles catalogue as `GET /admin/roles/assignable` returns it (two system roles suffice for tests). */
export function rolesCatalogue(): RoleView[] {
  return [
    {
      id: SA_ROLE_ID,
      roleKey: "super_admin",
      name: "Super Admin",
      isSystem: true,
      capabilities: [],
    },
    {
      id: FINANCE_ROLE_ID,
      roleKey: "finance",
      name: "Finance / Accounts",
      isSystem: true,
      capabilities: [],
    },
  ];
}

/** One grantable capability as a role's resolved `capabilities[]` carries it. */
export function capabilityViewFixture(overrides: Partial<CapabilityView> = {}): CapabilityView {
  return {
    id: "weddings.weddings.read:assigned",
    module: "weddings",
    resource: "weddings",
    action: "read",
    scope: "assigned",
    label: "Read — Weddings (assigned)",
    isEscalationLocked: false,
    sourceRoles: ["PM"],
    ...overrides,
  };
}

/** A role as `GET /admin/roles/assignable` returns it; a system role with no capabilities by default. */
export function roleViewFixture(overrides: Partial<RoleView> = {}): RoleView {
  return {
    id: "018f0000-0000-7000-8000-0000000006b1",
    roleKey: "sales",
    name: "Sales / Relationship Manager",
    isSystem: true,
    capabilities: [],
    ...overrides,
  };
}

/** A staff-user update as `GET /admin/audit-events` returns it, with masked before/after images. */
export function auditEventFixture(overrides: Partial<AuditEventView> = {}): AuditEventView {
  return {
    id: "018f0000-0000-7000-8000-0000000007a1",
    actorUserId: STAFF_USER_ID,
    actorType: "user",
    action: "update",
    entityType: "staff_user",
    entityId: STAFF_USER_ID,
    projectId: null,
    before: { status: "invited" },
    after: { status: "active" },
    ipAddress: "203.0.113.4",
    requestId: "req_abc123",
    occurredAt: inNovember(5, 18),
    ...overrides,
  };
}

/** One notification as `GET /notifications` returns it: the delivery view, with no recipient field. */
export function notificationFixture(overrides: Partial<NotificationView> = {}): NotificationView {
  return {
    id: "018f0000-0000-7000-8000-0000000008a1",
    channel: "email",
    templateKey: "client.invite",
    status: "delivered",
    entityType: "client_account",
    entityId: STAFF_USER_ID,
    createdAt: inNovember(5, 18),
    sentAt: inNovember(5, 18, 5),
    deliveredAt: inNovember(5, 18, 9),
    ...overrides,
  };
}

/** The notification templates config as `GET /admin/configurations/notification.templates` returns it. */
export function notificationTemplatesConfig(): ConfigView {
  return {
    key: "notification.templates",
    value: {
      "staff.invite": {
        email: {
          subject: "Your AMPM invitation",
          html: "<p>Hi {{name}}, activate at {{activationUrl}}.</p>",
          text: "Hi {{name}}, activate at {{activationUrl}}.",
        },
      },
      "booking.reminder": {
        sms: { text: "Your site visit is on {{date}}." },
        push: { title: "Site visit", body: "Tomorrow at {{time}}." },
      },
    },
  };
}

/** The configuration inventory as `GET /admin/configurations` returns it (a representative subset). */
export function configurationsList(): ConfigListView {
  return {
    entries: [
      {
        key: "session.idle_timeouts",
        value: { staffMinutes: 720, clientMinutes: 43200, demoMinutes: 43200 },
      },
      { key: "feature.flags", value: {} },
      { key: "hotel.verification_policy", value: { maxAgeDays: 90 } },
      {
        key: "consultancy.chargeable_services",
        value: { chargeableServiceKeys: ["negotiation", "site_visit"] },
      },
      {
        key: "notification.templates",
        value: { "staff.invite": { email: { subject: "x", html: "y", text: "z" } } },
      },
    ],
  };
}

/** The same settings whole, as the server sends them: nothing without a value but what `policy` takes away. */
export function wholeConfigurationsList(
  policy: Readonly<Record<string, unknown>> = {},
): ConfigListView {
  const whole = (key: ConfigKey, over: Readonly<Record<string, unknown>> = {}): ConfigView => {
    const value = CONFIG_REGISTRY[key].default;
    return { key, value: { ...(value as Record<string, unknown>), ...over } };
  };
  const answered = { replyTo: "forms@example.com", helpContact: "+911234567890" };
  return {
    entries: [
      whole("session.idle_timeouts"),
      whole("hotel.verification_policy"),
      whole("hotel_form.policy", { ...answered, ...policy }),
    ],
  };
}

/** The signed-in principal as `GET /me` returns it; a staff Super Admin by default. */
export function meFixture(roles: MeResponse["roles"] = ["SA"]): MeResponse {
  return {
    principal: {
      type: "staff",
      userId: "018f0000-0000-7000-8000-00000000c0f1",
      name: "Eva Menon",
      email: "eva@example.com",
      phone: null,
      status: "active",
      lastLoginAt: null,
    },
    roles,
    customRoles: [],
    customCapabilities: [],
    memberships: [],
    entitlements: {
      modules: [],
      readOnlyModules: [],
      hotelReach: [],
      financeReach: [],
      requestTypes: { wedding: [], account: [] },
    },
    isDemo: false,
  };
}
