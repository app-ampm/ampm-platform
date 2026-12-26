import type { IconName } from "@ampm/ui";
import type { Href } from "expo-router";

import { checkInHref } from "@/features/check-ins/check-ins.format";
import { closingHref } from "@/features/closing/closing.format";
import { lostPropertyHref } from "@/features/lost-property/lost-property.format";

import type { WeddingSection } from "./wedding-here";
import {
  weddingApprovalsHref,
  weddingBudgetHref,
  weddingContractsHref,
  weddingDesignsHref,
  weddingFilesHref,
  weddingFunctionsHref,
  weddingHotelsHref,
  weddingHref,
  weddingInvitationsHref,
  weddingMenusHref,
  weddingPaymentsHref,
  weddingPeopleHref,
  weddingProductionHref,
  weddingRunOfShowHref,
  weddingTodayHref,
  weddingReadinessHref,
  weddingRequestsHref,
  weddingRoomsHref,
  weddingIncidentsHref,
  weddingRosterHref,
  weddingVendorsHref,
} from "./weddings.format";

export interface WeddingPage {
  readonly value: WeddingSection;
  readonly label: string;
  readonly icon: IconName;
  /** The heading it stands under in the team's menu. */
  readonly group?: string | undefined;
  readonly hrefOf: (projectId: string) => Href;
}

const DESIGN = "Design";
const BOOKINGS = "Bookings";
const MONEY = "Money";
const FAMILY = "With the family";
const DAY = "The day";

/** Every page of a wedding, in the order and the groups of the team's menu. Who may open it: `useWeddingPages`. */
export const WEDDING_PAGES: readonly WeddingPage[] = [
  { value: "overview", label: "Overview", icon: "heart", hrefOf: weddingHref },
  { value: "functions", label: "Functions", icon: "party", hrefOf: weddingFunctionsHref },
  { value: "people", label: "People", icon: "users", hrefOf: weddingPeopleHref },
  {
    value: "designs",
    label: "Designs",
    icon: "sparkles",
    group: DESIGN,
    hrefOf: weddingDesignsHref,
  },
  {
    value: "invitations",
    label: "Invitations",
    icon: "mail",
    group: DESIGN,
    hrefOf: weddingInvitationsHref,
  },
  { value: "menus", label: "Menus", icon: "utensils", group: DESIGN, hrefOf: weddingMenusHref },
  { value: "files", label: "Files", icon: "folder", group: DESIGN, hrefOf: weddingFilesHref },
  { value: "hotels", label: "Hotels", icon: "hotel", group: BOOKINGS, hrefOf: weddingHotelsHref },
  { value: "rooms", label: "Rooms", icon: "bed", group: BOOKINGS, hrefOf: weddingRoomsHref },
  {
    value: "vendors",
    label: "Vendors",
    icon: "store",
    group: BOOKINGS,
    hrefOf: weddingVendorsHref,
  },
  {
    value: "contracts",
    label: "Contracts",
    icon: "handshake",
    group: BOOKINGS,
    hrefOf: weddingContractsHref,
  },
  { value: "budget", label: "Budget", icon: "wallet", group: MONEY, hrefOf: weddingBudgetHref },
  {
    value: "payments",
    label: "Payments",
    icon: "rupee",
    group: MONEY,
    hrefOf: weddingPaymentsHref,
  },
  {
    value: "approvals",
    label: "Approvals",
    icon: "check-circle",
    group: FAMILY,
    hrefOf: weddingApprovalsHref,
  },
  {
    value: "requests",
    label: "Requests",
    icon: "message",
    group: FAMILY,
    hrefOf: weddingRequestsHref,
  },
  {
    value: "today",
    label: "On the day",
    icon: "activity",
    group: DAY,
    hrefOf: weddingTodayHref,
  },
  {
    value: "run-of-show",
    label: "Run of show",
    icon: "clock",
    group: DAY,
    hrefOf: weddingRunOfShowHref,
  },
  {
    value: "check-in",
    label: "Check guests in",
    icon: "user-plus",
    group: DAY,
    hrefOf: checkInHref,
  },
  {
    value: "roster",
    label: "Staff roster",
    icon: "users",
    group: DAY,
    hrefOf: weddingRosterHref,
  },
  {
    value: "incidents",
    label: "Incidents",
    icon: "siren",
    group: DAY,
    hrefOf: weddingIncidentsHref,
  },
  {
    value: "lost-and-found",
    label: "Lost and found",
    icon: "key",
    group: DAY,
    hrefOf: lostPropertyHref,
  },
  {
    value: "production",
    label: "Artists and stage",
    icon: "sliders",
    group: DAY,
    hrefOf: weddingProductionHref,
  },
  {
    value: "readiness",
    label: "Checks",
    icon: "list-checks",
    group: DAY,
    hrefOf: weddingReadinessHref,
  },
  {
    value: "closing",
    label: "Closing",
    icon: "check-circle",
    group: DAY,
    hrefOf: closingHref,
  },
];
