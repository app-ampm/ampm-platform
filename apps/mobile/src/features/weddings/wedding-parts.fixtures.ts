import type { StaffRoleCode } from "@ampm/core";

/*
 * The parts of a wedding every role could open on 25 December 2026, before the team's new menu
 * (docs/planning/team-dashboard-plan.md, step 1), in the order of the tabs there were. However they are drawn, nobody may
 * lose or gain one.
 */
export const WEDDING_PARTS: Readonly<Record<StaffRoleCode, string>> = {
  SA: "Overview, Functions, Designs, Vendors, Budget, Invitations, Contracts, Payments, Requests, Approvals, Files, People, Hotels",
  SM: "Overview, Functions, Contracts, Payments, Requests, Files, People",
  HT: "Overview, Functions, Budget, Contracts, Payments, Requests, Files, Hotels",
  PM: "Overview, Functions, Designs, Vendors, Budget, Invitations, Contracts, Payments, Requests, Approvals, Files, People, Hotels",
  CD: "Overview, Functions, Designs, Vendors, Budget, Invitations, Requests, Files, People, Hotels",
  VC: "Overview, Functions, Designs, Vendors, Budget, Contracts, Payments, Requests, Files, People, Hotels",
  RG: "Overview, Functions, Designs, Invitations, Requests, Files, People, Hotels",
  HL: "Overview, Functions, Designs, Vendors, Budget, Requests, Files, People, Hotels",
  FA: "Overview, Functions, Vendors, Budget, Contracts, Payments, Requests, Files",
};
