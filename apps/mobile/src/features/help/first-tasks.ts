import type { StaffRoleCode } from "@ampm/core";

import type { StaffPage } from "@/navigation/staff-area.types";

/** One thing to begin with, and the page it is done on. */
export interface FirstTask {
  readonly title: string;
  /** How it goes, in a sentence or two. */
  readonly line: string;
  readonly href: StaffPage["href"];
  readonly button: string;
}

/** What each role starts with on its first day (D-476). A role made by hand starts with the first page of its work. */
export const FIRST_TASKS: Readonly<Record<StaffRoleCode, FirstTask>> = {
  SA: {
    title: "See who is on your team",
    line: "Invite whoever is missing, and check what each of them can open.",
    href: "/admin/users",
    button: "Open People",
  },
  SM: {
    title: "Call the people who asked about AMPM",
    line: "Whoever needs a call first stands on top. Write down what they said, and when to call again.",
    href: "/leads",
    button: "Open Leads",
  },
  HT: {
    title: "Check the oldest hotel rates",
    line: "Ask the hotel and write down what it says, so that clients see prices they can trust.",
    href: "/hotels-admin/verifications",
    button: "Open Rates to check",
  },
  PM: {
    title: "Open the weddings you run",
    line: "Each has its functions, its budget, its people and what the family still has to approve.",
    href: "/weddings",
    button: "Open Weddings",
  },
  CD: {
    title: "Open a wedding and look at its designs",
    line: "Put a design there, and the family says yes or asks for a change.",
    href: "/weddings",
    button: "Open Weddings",
  },
  VC: {
    title: "Look through our vendors",
    line: "Add whoever is missing, with what they do and whom to call.",
    href: "/vendors",
    button: "Open Vendors",
  },
  RG: {
    title: "See which families have not answered",
    line: "Choose the wedding, then remind them or call them.",
    href: "/guests",
    button: "Open the guest list",
  },
  HL: {
    title: "See who still needs a room",
    line: "Choose the wedding, then give each family theirs.",
    href: "/guests/rooms",
    button: "Open Rooms",
  },
  FA: {
    title: "See what is due",
    line: "What families still have to pay for their weddings, and what we owe hotels and vendors.",
    href: "/finance/weddings",
    button: "Open Wedding payments",
  },
};
