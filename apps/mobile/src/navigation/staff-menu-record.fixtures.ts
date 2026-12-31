import type { StaffRoleCode } from "@ampm/core";

import type { StaffAreaKey } from "./staff-area.types";

/*
 * What every role could open on 25 December 2026, before the team's new menu (docs/planning/team-dashboard-plan.md,
 * step 1): written from the app's own answers, by address, with the weddings' switch off and on. Nobody may lose or
 * gain a page by how a menu is drawn. When a role is meant to open something new, change its line here with it.
 */

/** A role's menu: the pages of each area, or the area's own address where it lists none, with a space between. */
export interface RecordedMenu {
  readonly menu: Readonly<Partial<Record<StaffAreaKey, string>>>;
  /** The phone's tabs of the old menu, More (which is Settings) last, and what waits in More. */
  readonly tabs: string;
  readonly inMore: string;
}

export interface RecordedRole {
  readonly who: string;
  readonly roles: readonly StaffRoleCode[];
  readonly customCapabilities?: readonly string[] | undefined;
  readonly off: RecordedMenu;
  readonly on: RecordedMenu;
}

const OWN_SETTINGS = "/account /account/notifications /help";
const ADMIN_SETTINGS =
  "/admin/users /admin/roles /admin/plans /admin/reference-data /admin/notification-templates /admin/configuration /admin/audit /admin/notifications /admin/legal /admin/documents /admin/hotel-contributors /admin/hotel-retention /admin/developer";
const HOTELS =
  "/hotels-admin /hotels-admin/destinations /hotels-admin/verifications /hotels-admin/requests /hotels-admin/import /leads/saved-hotels";

/** What every role has, while weddings are off and once they are on. */
const EVERYONE = { home: "/home", chat: "/chat", settings: OWN_SETTINGS };
const EVERYONE_ON = { ...EVERYONE, home: "/home /home/calendar", tasks: "/tasks" };

/** Whoever works on weddings only, while those are switched off. */
const CHATS_ALONE: RecordedMenu = {
  menu: EVERYONE,
  tabs: "home chat settings",
  inMore: "",
};

export const RECORDED_ROLES: readonly RecordedRole[] = [
  {
    who: "the Super Admin",
    roles: ["SA"],
    off: {
      menu: {
        home: "/home",
        chat: "/chat",
        enquiries: "/enquiries",
        leads: "/leads /leads/accounts",
        hotels: HOTELS,
        finance: "/finance /finance/reconciliation /leads/funnel",
        settings: `${OWN_SETTINGS} ${ADMIN_SETTINGS}`,
      },
      tabs: "home chat enquiries leads settings",
      inMore: "hotels finance",
    },
    on: {
      menu: {
        home: "/home /home/calendar",
        chat: "/chat",
        enquiries: "/enquiries",
        leads: "/leads /leads/accounts",
        hotels: HOTELS,
        weddings: "/weddings /weddings/new /weddings/requests",
        vendors: "/vendors /vendors/categories",
        tasks: "/tasks",
        finance:
          "/finance /finance/weddings /finance/reconciliation /finance/reports /finance/books /leads/funnel",
        settings: `${OWN_SETTINGS} ${ADMIN_SETTINGS}`,
      },
      tabs: "home chat enquiries leads settings",
      inMore: "hotels weddings vendors tasks finance",
    },
  },
  {
    who: "Sales",
    roles: ["SM"],
    off: {
      menu: {
        ...EVERYONE,
        enquiries: "/enquiries",
        leads: "/leads /leads/accounts",
        finance: "/finance /leads/funnel",
      },
      tabs: "home chat enquiries leads settings",
      inMore: "finance",
    },
    on: {
      menu: {
        ...EVERYONE_ON,
        enquiries: "/enquiries",
        leads: "/leads /leads/accounts",
        weddings: "/weddings /weddings/new /weddings/requests",
        vendors: "/vendors",
        finance: "/finance /finance/weddings /finance/reports /leads/funnel",
      },
      tabs: "home chat enquiries leads settings",
      inMore: "weddings vendors tasks finance",
    },
  },
  {
    who: "the hotel team",
    roles: ["HT"],
    off: {
      menu: {
        ...EVERYONE,
        enquiries: "/enquiries",
        leads: "/leads /leads/accounts",
        hotels: HOTELS,
      },
      tabs: "home chat enquiries leads settings",
      inMore: "hotels",
    },
    on: {
      menu: {
        ...EVERYONE_ON,
        enquiries: "/enquiries",
        leads: "/leads /leads/accounts",
        hotels: HOTELS,
        weddings: "/weddings /weddings/requests",
        finance: "/finance/reports",
      },
      tabs: "home chat enquiries leads settings",
      inMore: "hotels weddings tasks finance",
    },
  },
  {
    who: "a Project Manager",
    roles: ["PM"],
    off: {
      menu: { home: "/home", chat: "/chat", leads: "/leads", settings: OWN_SETTINGS },
      tabs: "home chat leads settings",
      inMore: "",
    },
    on: {
      menu: {
        ...EVERYONE_ON,
        enquiries: "/enquiries",
        leads: "/leads",
        weddings: "/weddings /weddings/new /weddings/requests",
        vendors: "/vendors",
        finance: "/finance/weddings /finance/reports",
      },
      tabs: "home weddings tasks chat settings",
      inMore: "enquiries leads vendors finance",
    },
  },
  {
    who: "Creative",
    roles: ["CD"],
    off: CHATS_ALONE,
    on: {
      menu: { ...EVERYONE_ON, weddings: "/weddings /weddings/requests", vendors: "/vendors" },
      tabs: "home weddings tasks chat settings",
      inMore: "vendors",
    },
  },
  {
    who: "the Vendor Coordinator",
    roles: ["VC"],
    off: CHATS_ALONE,
    on: {
      menu: {
        ...EVERYONE_ON,
        weddings: "/weddings /weddings/requests",
        vendors: "/vendors /vendors/categories",
        finance: "/finance/reports",
      },
      tabs: "home weddings vendors tasks settings",
      inMore: "chat finance",
    },
  },
  {
    who: "RSVP",
    roles: ["RG"],
    off: CHATS_ALONE,
    on: {
      menu: { ...EVERYONE_ON, weddings: "/weddings /weddings/requests" },
      tabs: "home weddings tasks chat settings",
      inMore: "",
    },
  },
  {
    who: "Hospitality",
    roles: ["HL"],
    off: CHATS_ALONE,
    on: {
      menu: { ...EVERYONE_ON, weddings: "/weddings /weddings/requests", vendors: "/vendors" },
      tabs: "home weddings tasks chat settings",
      inMore: "vendors",
    },
  },
  {
    who: "Finance",
    roles: ["FA"],
    off: {
      menu: { ...EVERYONE, enquiries: "/enquiries", finance: "/finance /finance/reconciliation" },
      tabs: "home chat enquiries finance settings",
      inMore: "",
    },
    on: {
      menu: {
        ...EVERYONE_ON,
        enquiries: "/enquiries",
        weddings: "/weddings /weddings/requests",
        vendors: "/vendors",
        finance:
          "/finance /finance/weddings /finance/reconciliation /finance/reports /finance/books",
      },
      tabs: "home chat enquiries weddings settings",
      inMore: "vendors tasks finance",
    },
  },
  {
    who: "someone with no role yet",
    roles: [],
    off: {
      menu: { home: "/home", settings: OWN_SETTINGS },
      tabs: "home settings",
      inMore: "",
    },
    on: {
      menu: { home: "/home", settings: OWN_SETTINGS },
      tabs: "home settings",
      inMore: "",
    },
  },
  {
    who: "Sales who is also on the hotel team",
    roles: ["SM", "HT"],
    off: {
      menu: {
        ...EVERYONE,
        enquiries: "/enquiries",
        leads: "/leads /leads/accounts",
        hotels: HOTELS,
        finance: "/finance /leads/funnel",
      },
      tabs: "home chat enquiries leads settings",
      inMore: "hotels finance",
    },
    on: {
      menu: {
        ...EVERYONE_ON,
        enquiries: "/enquiries",
        leads: "/leads /leads/accounts",
        hotels: HOTELS,
        weddings: "/weddings /weddings/new /weddings/requests",
        vendors: "/vendors",
        finance: "/finance /finance/weddings /finance/reports /leads/funnel",
      },
      tabs: "home chat enquiries leads settings",
      inMore: "hotels weddings vendors tasks finance",
    },
  },
  {
    who: "a Project Manager who also designs",
    roles: ["PM", "CD"],
    off: {
      menu: { home: "/home", chat: "/chat", leads: "/leads", settings: OWN_SETTINGS },
      tabs: "home chat leads settings",
      inMore: "",
    },
    on: {
      menu: {
        ...EVERYONE_ON,
        enquiries: "/enquiries",
        leads: "/leads",
        weddings: "/weddings /weddings/new /weddings/requests",
        vendors: "/vendors",
        finance: "/finance/weddings /finance/reports",
      },
      tabs: "home weddings tasks chat settings",
      inMore: "enquiries leads vendors finance",
    },
  },
  {
    who: "a role AMPM made itself, for leads and enquiries",
    roles: [],
    customCapabilities: ["crm.leads.read:all", "consultancy.enquiries.read:all"],
    off: {
      menu: {
        home: "/home",
        enquiries: "/enquiries",
        leads: "/leads",
        settings: OWN_SETTINGS,
      },
      tabs: "home enquiries leads settings",
      inMore: "",
    },
    on: {
      menu: {
        home: "/home",
        enquiries: "/enquiries",
        leads: "/leads",
        settings: OWN_SETTINGS,
      },
      tabs: "home enquiries leads settings",
      inMore: "",
    },
  },
];
