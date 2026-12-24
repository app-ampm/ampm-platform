import type { LoadRole } from "./staff.js";

/*
 * What each page of the team app asks the API for, as the app asked it on 24 December 2026, with the ids of the
 * wedding left open. A page is the whole of it, asked at once: that is what a person waits for.
 */

/** Asked on every page: who is signed in, and what the menu counts. */
const SHELL = [
  "/me/legal-consent",
  "/me",
  "/me/notifications/unread-count",
  "/chat/conversations?status=open&limit=100",
  "/client-requests-admin/counts",
  "/tasks/overview?who=mine",
] as const;

const WEDDING = "/projects-admin/weddings/:wedding";

const PAGES = {
  home: ["/dashboard", "/chat/console", "/projects-admin/late", "/tasks?who=mine&when=due&limit=5"],
  weddings: ["/projects-admin/weddings/counts", "/projects-admin/weddings?view=coming_up&limit=50"],
  overview: [
    WEDDING,
    "/approvals-admin/weddings/:wedding",
    "/approvals-admin/approvals?state=waiting&projectId=:wedding",
    `${WEDDING}/late`,
    `${WEDDING}/changes`,
    `${WEDDING}/functions`,
    "/tasks?projectId=:wedding&limit=4",
    `${WEDDING}/budget`,
    `${WEDDING}/budget/costs`,
    `${WEDDING}/payments`,
  ],
  budget: [
    WEDDING,
    `${WEDDING}/budget`,
    `${WEDDING}/budget/costs`,
    `${WEDDING}/budget/proposals`,
    `${WEDDING}/changes`,
    `${WEDDING}/payments`,
  ],
  budgetLine: [
    WEDDING,
    `${WEDDING}/budget/lines/:line`,
    `${WEDDING}/budget/lines/:line/cost-entries`,
    `${WEDDING}/budget/lines/:line/history`,
    `${WEDDING}/budget/lines/:line/costs`,
  ],
  functions: [WEDDING, `${WEDDING}/functions`],
  vendors: [
    WEDDING,
    `${WEDDING}/vendors`,
    `${WEDDING}/vendor-proposals`,
    `${WEDDING}/vendor-quotes`,
  ],
  designs: [WEDDING, `${WEDDING}/designs`],
  payments: [WEDDING, `${WEDDING}/payments`, `${WEDDING}/bills`],
  contracts: [WEDDING, `${WEDDING}/contracts/client`, `${WEDDING}/contracts/suppliers`],
  approvals: [
    WEDDING,
    "/approvals-admin/weddings/:wedding",
    "/approvals-admin/approvals?state=waiting&projectId=:wedding",
    "/approvals-admin/approvals?state=decided&projectId=:wedding",
  ],
  hotels: [WEDDING, `${WEDDING}/places`],
  tasks: ["/tasks/overview?who=everyone", "/tasks?who=everyone&limit=100&state=open"],
  requests: ["/client-requests-admin/requests?view=to_answer"],
  calendar: ["/projects-admin/calendar?from=2026-12-01&to=2026-12-31"],
  money: [
    "/projects-admin/payment-milestones?limit=1",
    "/projects-admin/bills?limit=1",
    "/projects-admin/payment-milestones?view=late",
    "/projects-admin/bills?view=late",
    "/projects-admin/payment-milestones?view=soon",
  ],
  reports: [
    "/projects-admin/reports/budgets",
    "/projects-admin/reports/margins",
    "/projects-admin/reports/vendors",
  ],
} as const;

export type LoadPage = keyof typeof PAGES;

/** Where each role spends its day: mostly dashboards and budgets, as AC-34.3 has it. */
export const ROUNDS: Readonly<Record<LoadRole, readonly LoadPage[]>> = {
  project_manager: [
    "home",
    "overview",
    "budget",
    "budgetLine",
    "vendors",
    "tasks",
    "overview",
    "budget",
    "payments",
    "approvals",
    "calendar",
    "requests",
  ],
  creative: ["home", "weddings", "designs", "functions", "tasks", "designs", "calendar"],
  vendor_coordinator: ["home", "weddings", "vendors", "contracts", "tasks", "vendors", "calendar"],
  hotel_team: ["home", "weddings", "hotels", "functions", "tasks", "calendar"],
  sales: ["home", "weddings", "functions", "payments", "requests", "tasks"],
  finance: ["home", "money", "budget", "budgetLine", "payments", "contracts", "reports", "budget"],
  super_admin: ["home", "weddings", "overview", "budget", "money", "reports", "tasks", "approvals"],
};

/** The role may not read some of a page, and the app does not ask for that part. */
const NOT_FOR: Partial<Record<LoadRole, RegExp>> = {
  hotel_team: /^\/(client-requests-admin\/requests|approvals-admin)/,
  finance: /\/changes$/,
  vendor_coordinator: /\/contracts\/client$/,
  sales: /\/bills$/,
};

/** Everything one page asks for, with the wedding's ids filled in. */
export function askedBy(
  role: LoadRole,
  page: LoadPage,
  ids: { readonly wedding: string; readonly line: string },
): readonly string[] {
  return [...SHELL, ...PAGES[page]]
    .filter((path) => !NOT_FOR[role]?.test(path))
    .map((path) => path.replaceAll(":wedding", ids.wedding).replaceAll(":line", ids.line));
}
