import type {
  Incident,
  IncidentCreateInput,
  IncidentMoveRequest,
  WeddingIncidents,
} from "@ampm/core";
import { expect } from "vitest";

import { IncidentsGoingUp } from "../src/modules/incidents/incidents-going-up.service.js";
import type { WeddingDaySuite } from "./wedding-day-suite.js";

export const PM = "local:pm";
export const PAGE = "/incidents";
export const MINUTE_MS = 60_000;

/**
 * What the suites on incidents do again and again (D-411), on one wedding and one function of it.
 *
 *   const { report, move, now } = incidentsOf(day, { projectId, functionId });
 */
export function incidentsOf(
  day: WeddingDaySuite,
  { projectId: id, functionId }: { readonly projectId: string; readonly functionId: string },
) {
  const read = async (projectId = id, subject = PM): Promise<WeddingIncidents> => {
    const res = await day.on(subject, "get", projectId, PAGE);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data;
  };
  const words = (extra: Partial<IncidentCreateInput> = {}): IncidentCreateInput => ({
    functionId,
    category: "venue",
    severity: "medium",
    title: "Lights flicker",
    description: null,
    holder: null,
    ...extra,
  });
  const report = async (
    extra: Partial<IncidentCreateInput> = {},
    subject = PM,
    projectId = id,
  ): Promise<Incident> => {
    const known = (await read(projectId)).incidents.map((row) => row.id);
    const res = await day.on(subject, "post", projectId, PAGE, words(extra));
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    const made = (await read(projectId)).incidents.find((row) => !known.includes(row.id));
    if (!made) throw new Error("no incident was reported");
    return made;
  };
  const now = async ({ id: incidentId }: Incident): Promise<Incident> => {
    const found = (await read()).incidents.find((row) => row.id === incidentId);
    if (!found) throw new Error("the incident is gone");
    return found;
  };
  const move = async (
    subject: string,
    incident: Incident,
    status: Incident["status"],
    extra: Partial<IncidentMoveRequest> = {},
  ) => {
    const { version } = await now(incident);
    const body = { status, text: null, version, ...extra };
    return day.on(subject, "put", id, `${PAGE}/${incident.id}/status`, body);
  };
  const give = async (subject: string, incident: Incident, holder: object, nextCheckAt = null) => {
    const { version } = await now(incident);
    const body = { holder, nextCheckAt, version };
    return day.on(subject, "put", id, `${PAGE}/${incident.id}/holder`, body);
  };
  const told = async (login: string, templateKey: string): Promise<number> =>
    day.suite.prisma.notification.count({
      where: {
        templateKey,
        channel: "in_app",
        recipientId: await day.suite.userId(login),
        entityId: id,
      },
    });
  const goUp = (inMinutes: number) =>
    day.suite.app.get(IncidentsGoingUp).run(new Date(Date.now() + inMinutes * MINUTE_MS));
  return { read, words, report, now, move, give, told, goUp };
}
