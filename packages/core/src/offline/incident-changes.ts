import { lineKindOf } from "../incidents";
import type {
  Incident,
  IncidentHolder,
  IncidentLine,
  IncidentMoving,
  WeddingIncidents,
} from "../schemas/incidents";
import type { PhoneChangeOf } from "../schemas/phone-changes";
import type { DayPerson } from "../schemas/wedding-day";
import { timedUuid } from "./ids";

/*
 * A wedding's incidents with what somebody did about them without a signal (D-413), as `phone-changes.ts` does it for the
 * rest of the day.
 */

/** Everything a phone does about an incident. */
export type IncidentChange = PhoneChangeOf<
  "incident_report" | "incident_note" | "incident_move" | "incident_give"
>;

/** A line under the change's own id, which AMPM gives a note too. */
const lineOf = (
  kind: IncidentLine["kind"],
  { id, happenedAt }: Pick<IncidentChange, "id" | "happenedAt">,
  by: DayPerson,
): IncidentLine => ({ id, kind, at: happenedAt, by: by.name, to: null, text: null });

/** Whom it goes to, with the number of somebody of AMPM's as the wedding's people have it. */
function holderOf(
  sent: PhoneChangeOf<"incident_give">["body"]["holder"],
  { people }: WeddingIncidents,
): IncidentHolder {
  if (!("userId" in sent)) return { userId: null, ...sent };
  const known = people.find(({ id }) => id === sent.userId);
  return { userId: sent.userId, name: known?.name ?? "", phone: known?.phone ?? null };
}

function reported(
  change: PhoneChangeOf<"incident_report">,
  by: DayPerson,
  all: WeddingIncidents,
): Incident {
  const { id, happenedAt } = change;
  const { holder: sent, ...said } = change.body;
  const holder = sent && holderOf(sent, all);
  // Another id than the first line's, and the same one each time.
  const given = holder && {
    ...lineOf("given", { id: timedUuid(id, 0), happenedAt }, by),
    to: holder.name,
  };
  return {
    ...said,
    ...{ id, holder, status: holder ? "assigned" : "open" },
    ...{ reportedBy: { id: by.id, name: by.name }, reportedAt: happenedAt },
    // Only AMPM knows after how long it goes up, and counts from when it hears of it.
    ...{
      nextCheckAt: null,
      goesUpAt: null,
      wentUpAt: null,
      photos: [],
      fixedAt: null,
      fixedBy: null,
      fix: null,
    },
    ...{ isShownToFamily: false, version: 1 },
    lines: [lineOf("reported", change, by), ...(given ? [given] : [])],
  };
}

/** What a move leaves on an incident besides where it is. */
function leftBy({ status, text }: IncidentMoving, at: string, by: DayPerson): Partial<Incident> {
  if (status === "escalated") return { wentUpAt: at, goesUpAt: null };
  if (status === "resolved") {
    return { fixedAt: at, fixedBy: by.name, fix: text, nextCheckAt: null, goesUpAt: null };
  }
  const isBack = status === "open" || status === "assigned";
  return isBack ? { fixedAt: null, fixedBy: null, fix: null } : {};
}

const isSameHolder = (one: IncidentHolder | null, other: IncidentHolder | null): boolean =>
  one?.userId === other?.userId && (one?.userId != null || one?.name === other?.name);

function changed(
  incident: Incident,
  change: Exclude<IncidentChange, { readonly kind: "incident_report" }>,
  by: DayPerson,
  all: WeddingIncidents,
): Incident {
  const { happenedAt: at } = change;
  if (change.kind === "incident_note") {
    const { text } = change.body;
    const isThere = incident.lines.some(({ id }) => id === change.id);
    const line = { ...lineOf("note", change, by), text };
    return isThere ? incident : { ...incident, lines: [...incident.lines, line] };
  }
  if (change.kind === "incident_move") {
    const { status, text } = change.body;
    if (incident.status !== change.seen) return incident;
    const line = { ...lineOf(lineKindOf(status), change, by), text };
    const lines = [...incident.lines, line];
    return { ...incident, status, ...leftBy(change.body, at, by), lines };
  }
  if (!isSameHolder(incident.holder, change.seen)) return incident;
  const { nextCheckAt } = change.body;
  const holder = holderOf(change.body.holder, all);
  if (isSameHolder(incident.holder, holder)) return { ...incident, nextCheckAt };
  const lines = [...incident.lines, { ...lineOf("given", change, by), to: holder.name }];
  return { ...incident, holder, nextCheckAt, status: "assigned", goesUpAt: null, lines };
}

/**
 * A wedding's incidents with one reported, written about, moved or given.
 *
 * @example
 * queryClient.setQueryData(key, (old) => old && withIncidentChanged(old, change, me.principal));
 */
export function withIncidentChanged(
  all: WeddingIncidents,
  change: IncidentChange,
  by: DayPerson,
): WeddingIncidents {
  if (change.kind === "incident_report") {
    const isThere = all.incidents.some(({ id }) => id === change.id);
    return isThere ? all : { ...all, incidents: [reported(change, by, all), ...all.incidents] };
  }
  const incidents = all.incidents.map((incident) =>
    incident.id === change.recordId ? changed(incident, change, by, all) : incident,
  );
  return { ...all, incidents };
}
