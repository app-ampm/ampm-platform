import type { Incident, IncidentLine, MeResponse, WeddingIncidents } from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { haldi, KABIR_ID, sangeet } from "../wedding-readiness/readiness.test-utils";
import {
  PRIYA_ID,
  WEDDING_ID,
  weddingsApi,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

/*
 * Test helpers for what goes wrong at a wedding (D-411), with the API that answers for it. Tests only; every name is made
 * up. It is twelve minutes past half past five on the Sangeet's day.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000091${suffix}`;

export const INCIDENTS = `/projects-admin/weddings/${WEDDING_ID}/incidents`;
export const NOW = "2027-02-13T12:12:00.000Z";
export const PRIYA = { id: PRIYA_ID, name: "Priya Manager", phone: "+911234567001" };
export const KABIR = { id: KABIR_ID, name: "Kabir Hospitality", phone: null };
export const EVA = { id: id("0301"), name: "Eva Admin", phone: "+911234567002" };
export const SANGEET = sangeet(null).function;
export const HALDI = haldi(null).function;
export const HOTEL = {
  userId: null,
  name: "Mr Solanki, hotel engineering",
  phone: "+91 12345 67890",
};

const line = (suffix: string, overrides: Partial<IncidentLine>): IncidentLine => ({
  id: id(suffix),
  kind: "reported",
  at: "2027-02-13T12:00:00.000Z",
  by: "Kabir Hospitality",
  to: null,
  text: null,
  ...overrides,
});

export const incidentFixture = (overrides: Partial<Incident> = {}): Incident => ({
  id: id("0101"),
  functionId: SANGEET.id,
  category: "venue",
  severity: "high",
  title: "Water near the stage cable",
  description: "The sprinkler came on during the test build.",
  status: "assigned",
  reportedBy: { id: KABIR.id, name: KABIR.name },
  reportedAt: "2027-02-13T12:00:00.000Z",
  holder: HOTEL,
  nextCheckAt: "2027-02-13T12:15:00.000Z",
  goesUpAt: null,
  wentUpAt: null,
  fixedAt: null,
  fixedBy: null,
  fix: null,
  isShownToFamily: false,
  lines: [
    line("0201", {}),
    line("0202", { kind: "given", to: HOTEL.name, by: PRIYA.name }),
    line("0203", { kind: "note", text: "Power is off at the stage" }),
  ],
  photos: [],
  version: 3,
  ...overrides,
});
export const WATER = incidentFixture();
export const VAN = incidentFixture({
  id: id("0102"),
  functionId: null,
  category: "transport",
  severity: "medium",
  title: "The van is late",
  description: null,
  status: "open",
  holder: null,
  nextCheckAt: null,
  lines: [line("0211", {})],
  version: 1,
});
export const FAINT = incidentFixture({
  id: id("0103"),
  functionId: HALDI.id,
  category: "guest",
  title: "A guest felt faint",
  status: "resolved",
  holder: null,
  nextCheckAt: null,
  reportedAt: "2027-02-12T06:00:00.000Z",
  fixedAt: "2027-02-12T06:09:00.000Z",
  fixedBy: PRIYA.name,
  fix: "Water and shade",
  lines: [
    line("0221", { at: "2027-02-12T06:00:00.000Z" }),
    line("0222", {
      kind: "fixed",
      at: "2027-02-12T06:09:00.000Z",
      by: PRIYA.name,
      text: "Water and shade",
    }),
  ],
  version: 2,
});

export const incidentsFixture = (overrides: Partial<WeddingIncidents> = {}): WeddingIncidents => ({
  functions: [HALDI, SANGEET],
  incidents: [WATER, VAN, FAINT],
  people: [PRIYA, KABIR],
  seniors: [EVA],
  ...overrides,
});

/** The incidents and every write on them, which answers with all of them. */
export function incidentsApi(
  me: MeResponse,
  data: WeddingIncidents = incidentsFixture(),
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  const all: Route = () => ok(data);
  const paths = data.incidents.flatMap((incident) => {
    const path = `${INCIDENTS}/${incident.id}`;
    return [path, `${path}/holder`, `${path}/status`, `${path}/notes`];
  });
  return weddingsApi(me, {
    ...Object.fromEntries([INCIDENTS, ...paths].map((path) => [path, all])),
    ...routes,
  });
}
