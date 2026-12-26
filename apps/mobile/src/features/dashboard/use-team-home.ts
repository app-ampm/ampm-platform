import { useState } from "react";

import {
  useDueBillViews,
  useDueMilestoneViews,
  useLateWeddings,
  useStaffDashboard,
  useTaskOverview,
  useTeamCalendar,
  useTeamToday,
  isFeatureOn,
} from "@ampm/api-client";
import {
  WEDDING_DAY_FEATURE,
  type CalendarEntry,
  type MeResponse,
  type PaymentsViews,
  type WeddingToday,
} from "@ampm/core";

import { CALENDAR_HREF } from "@/features/calendar/calendar.format";
import { useInbox, type Inbox } from "@/features/inbox/use-inbox";
import { dueNow } from "@/features/tasks/tasks.format";
import { useOwedPermissions } from "@/features/wedding-payments/use-owed-permissions";
import { useFailure } from "@/lib/use-failure";
import { staffPagesFor } from "@/navigation/staff-areas";
import { isOnOwnWeddings } from "@/navigation/staff-places";

import {
  daysAhead,
  firstThings,
  homeFigures,
  isAhead,
  isOwed,
  theirDay,
  type FirstThing,
  type HomeFigure,
} from "./team-home.format";

const NO_DAY = { leads: null, enquiries: null, hotels: null, subscriptions: null };

/** One read of the page as React Query gives it, as far as the page's shape needs to know. */
interface Query {
  readonly isLoading: boolean;
  readonly error: Error | null;
  readonly data?: unknown;
  readonly refetch: () => unknown;
}

/** The same, with a failure that stays while it is asked again. */
interface Read {
  readonly isLoading: boolean;
  readonly failure: Error | null;
  readonly refetch: () => unknown;
}

function useRead({ isLoading, error, data, refetch }: Query): Read {
  const failure = useFailure({ hasAnswer: data !== undefined, error });
  return { isLoading: isLoading && failure === null, failure, refetch };
}

const readAgain = (reads: readonly Read[]): void =>
  reads.filter(({ failure }) => failure !== null).forEach(({ refetch }) => void refetch());

/** A part of the page that shows once it holds something, and says so when it could not be read. */
export interface HomePart<Data> {
  readonly data: Data;
  readonly isThere: boolean;
  readonly error: Error | null;
  readonly retry: () => void;
}

function partOf<Data>(data: Data, isFull: boolean, reads: readonly Read[]): HomePart<Data> {
  const error = reads.find(({ failure }) => failure !== null)?.failure ?? null;
  return { data, isThere: isFull || error !== null, error, retry: () => readAgain(reads) };
}

/** What families owe, and what AMPM has to pay for those who may know. */
export interface HomeMoney {
  readonly families: PaymentsViews | undefined;
  readonly suppliers: PaymentsViews | undefined;
}

/** The money of the weddings, for whoever has the page it is looked after on. */
function useMoney(hasMoney: boolean) {
  const { readsClients, readsSuppliers } = useOwedPermissions();
  const families = useDueMilestoneViews({ enabled: hasMoney && readsClients });
  const suppliers = useDueBillViews({ enabled: hasMoney && readsSuppliers });
  const reads = [useRead(families), useRead(suppliers)] as const;
  const data: HomeMoney = { families: families.data, suppliers: suppliers.data };
  return {
    part: partOf(data, isOwed(data.families) || isOwed(data.suppliers), reads),
    families: { data: families.data, read: reads[0] },
    isLoading: reads.some(({ isLoading }) => isLoading),
  };
}

/** The person's own tasks and everyone's. Once it has shown, the card of theirs stays when the last is ticked. */
function useDueTasks(hasTasks: boolean) {
  const mine = useTaskOverview({ who: "mine" }, { enabled: hasTasks });
  const everyones = useTaskOverview({}, { enabled: hasTasks });
  const reads = { mine: useRead(mine), everyones: useRead(everyones) };
  const [hasShown, setShown] = useState(false);
  const isDue = mine.data !== undefined && dueNow(mine.data.counts) > 0;
  if (isDue && !hasShown) setShown(true);
  return {
    mine: mine.data?.counts,
    everyones: everyones.data?.counts,
    reads,
    isShown: hasTasks && (isDue || hasShown || reads.mine.failure !== null),
  };
}

/** What is on today at the weddings they open, once the wedding day is on. */
function useToday(me: MeResponse, hasWeddings: boolean) {
  const today = useTeamToday({ enabled: hasWeddings && isFeatureOn(me, WEDDING_DAY_FEATURE) });
  const read = useRead(today);
  const weddings: readonly WeddingToday[] = today.data?.weddings ?? [];
  return { part: partOf(weddings, weddings.length > 0, [read]), isLoading: read.isLoading };
}

/** The parts under the figures, each with a page of its own. */
function useBelow(pages: ReadonlySet<string>, now: Date) {
  const hasWeddings = pages.has("/weddings");
  const calendar = useTeamCalendar(daysAhead(now), { enabled: pages.has(CALENDAR_HREF) });
  const late = useLateWeddings({ enabled: hasWeddings });
  const reads = { calendar: useRead(calendar), late: useRead(late) };
  const entries: readonly CalendarEntry[] = calendar.data?.entries.filter(isAhead) ?? [];
  return {
    ahead: partOf(entries, entries.length > 0, [reads.calendar]),
    // It reads its own, and says itself when it cannot.
    hasLate: hasWeddings && ((late.data?.items.length ?? 0) > 0 || reads.late.failure !== null),
    isLoading: reads.calendar.isLoading || reads.late.isLoading,
  };
}

/** The lists of the inbox that could be read; the page says which could not. */
const listsRead = ({ kinds, failed }: Inbox) =>
  kinds.filter((kind) => !failed.some((list) => list.kind === kind));

export interface TeamHome {
  /** Until it is known who comes first. */
  readonly isPending: boolean;
  /** Why the day itself could not be read; everything else waits for it. */
  readonly error: Error | null;
  readonly retryDay: () => void;
  /** The weddings that are on today, before everything else. */
  readonly today: HomePart<readonly WeddingToday[]>;
  /** Whether their work is the weddings they are on: their tasks come first then. */
  readonly isOnWeddings: boolean;
  readonly first: readonly FirstThing[];
  readonly figures: readonly HomeFigure[];
  readonly inbox: Inbox;
  /** Whether the card of their own tasks is there. */
  readonly hasTasks: boolean;
  /** Why the count of tasks is not among the figures, when it could not be read. */
  readonly tasksError: Error | null;
  readonly retryTasks: () => void;
  readonly ahead: HomePart<readonly CalendarEntry[]>;
  readonly hasLate: boolean;
  readonly money: HomePart<HomeMoney>;
  /** Until it is known which of the parts below are there, so that they come together. */
  readonly isBelowPending: boolean;
  /** Whether the person has no list, no inbox and no tasks at all. */
  readonly isNobodys: boolean;
}

/**
 * Everything on the team's home in the new look, from the lists this person has: nothing is asked for that is not
 * theirs (docs/planning/team-dashboard-plan.md, step 8).
 *
 *   const home = useTeamHome(me, useMinute());
 */
export function useTeamHome(me: MeResponse, now: Date): TeamHome {
  const pages = staffPagesFor(me);
  const isOnWeddings = isOnOwnWeddings(me);
  const day = useStaffDashboard();
  const inbox = useInbox(now);
  const tasks = useDueTasks(pages.has("/tasks"));
  const money = useMoney(pages.has("/finance/weddings"));
  const below = useBelow(pages, now);
  const today = useToday(me, pages.has("/weddings"));
  const facts = {
    kinds: listsRead(inbox),
    items: inbox.items,
    more: inbox.more,
    day: theirDay(day.data ?? NO_DAY, pages),
    mine: tasks.mine,
    everyones: tasks.everyones,
    families: money.families.data,
    now,
  };
  const figures = homeFigures(facts, isOnWeddings);
  const isNobodys = inbox.kinds.length === 0 && figures.length === 0 && !pages.has("/tasks");
  const reads = [tasks.reads.mine, tasks.reads.everyones, money.families.read];
  return {
    isPending: [day, today, { isLoading: inbox.isPending }, ...reads].some(
      (each) => each.isLoading,
    ),
    error: day.data ? null : day.error,
    retryDay: () => void day.refetch(),
    retryTasks: () => readAgain(reads),
    today: today.part,
    isOnWeddings,
    first: firstThings(facts),
    figures,
    inbox,
    hasTasks: tasks.isShown,
    tasksError: tasks.reads.everyones.failure,
    ahead: below.ahead,
    hasLate: below.hasLate,
    money: money.part,
    isBelowPending: below.isLoading || money.isLoading,
    isNobodys,
  };
}
