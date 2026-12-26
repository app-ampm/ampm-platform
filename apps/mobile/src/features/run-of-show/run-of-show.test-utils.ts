import type { Cue, FunctionRunOfShow, MeResponse, SentCue, WeddingRunOfShow } from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { GOLD_SOUND } from "../wedding-production/production.test-utils";
import { haldi, KABIR_ID, sangeet } from "../wedding-readiness/readiness.test-utils";
import {
  PRIYA_ID,
  WEDDING_ID,
  weddingsApi,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

/*
 * Test helpers for the run of show of a wedding's functions (D-407), with the API that answers for it. Tests only; every
 * name is made up. The Sangeet of `sangeet` is on 13 February 2027 at half past seven.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000080${suffix}`;

export const RUN_OF_SHOW = `/projects-admin/weddings/${WEDDING_ID}/run-of-show`;

export const cueFixture = (overrides: Partial<Cue> = {}): Cue => ({
  id: id("0101"),
  title: "Doors open",
  // 18:30 in India.
  startsAt: "2027-02-13T13:00:00.000Z",
  endsAt: null,
  notes: "Lights at half",
  caller: { userId: KABIR_ID, name: "Kabir Hospitality" },
  vendor: null,
  status: "pending",
  startedAt: null,
  endedAt: null,
  skipReason: null,
  version: 1,
  ...overrides,
});
export const DOORS = cueFixture();
/** 21:00 to 21:45, with the photos at half past nine. */
export const DINNER = cueFixture({
  id: id("0102"),
  title: "Dinner opens",
  startsAt: "2027-02-13T15:30:00.000Z",
  endsAt: "2027-02-13T16:15:00.000Z",
  notes: null,
  caller: { userId: null, name: "Hotel kitchen" },
});
export const PHOTOS = cueFixture({
  id: id("0103"),
  title: "The couple’s photos",
  startsAt: "2027-02-13T16:00:00.000Z",
  notes: null,
  caller: { userId: PRIYA_ID, name: "Priya Manager" },
});
/** 00:15, the morning after. */
export const CARS = cueFixture({
  id: id("0104"),
  title: "Cars back to the lobby",
  startsAt: "2027-02-13T18:45:00.000Z",
  caller: null,
  notes: "Vans 1 to 4",
  vendor: { optionId: GOLD_SOUND.optionId, name: GOLD_SOUND.name },
});

/** A moment as the crew was sent it. */
export const asSent = (cue: Cue, overrides: Partial<SentCue> = {}): SentCue => ({
  id: cue.id,
  title: cue.title,
  startsAt: cue.startsAt,
  endsAt: cue.endsAt,
  notes: cue.notes,
  caller: cue.caller,
  vendor: cue.vendor,
  ...overrides,
});

/** Version 3: the doors a quarter of an hour later, a song that is gone since, and no photos yet. */
export const VERSION_3 = {
  version: 3,
  sentAt: "2027-02-05T04:42:00.000Z",
  sentBy: "Priya Manager",
  cues: [
    asSent(DOORS, { startsAt: "2027-02-13T13:15:00.000Z" }),
    asSent(DINNER),
    asSent(CARS),
    asSent(cueFixture({ id: id("0199"), title: "Last song" })),
  ],
};

export const sheetOf = (overrides: Partial<FunctionRunOfShow> = {}): FunctionRunOfShow => ({
  function: sangeet(null).function,
  isLive: false,
  cues: [DOORS, DINNER, PHOTOS, CARS],
  sent: VERSION_3,
  programmeLeft: 0,
  ...overrides,
});
/** The Haldi of the day before, with nothing on its sheet and two lines in its programme. */
export const HALDI_SHEET = sheetOf({
  function: haldi(null).function,
  cues: [],
  sent: null,
  programmeLeft: 2,
});

export const runOfShowFixture = (overrides: Partial<WeddingRunOfShow> = {}): WeddingRunOfShow => ({
  functions: [HALDI_SHEET, sheetOf()],
  people: [
    { id: PRIYA_ID, name: "Priya Manager" },
    { id: KABIR_ID, name: "Kabir Hospitality" },
  ],
  vendors: [GOLD_SOUND],
  ...overrides,
});

/** The run of show and every write on it, which answers with all of it. */
export function runOfShowApi(
  me: MeResponse,
  data: WeddingRunOfShow = runOfShowFixture(),
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  const all: Route = () => ok(data);
  const paths = [
    RUN_OF_SHOW,
    `${RUN_OF_SHOW}/cues`,
    ...data.functions.flatMap(({ function: fn, cues }) => [
      ...["from-programme", "shift", "versions"].map(
        (action) => `${RUN_OF_SHOW}/functions/${fn.id}/${action}`,
      ),
      ...(cues ?? []).flatMap((cue) => {
        const path = `${RUN_OF_SHOW}/cues/${cue.id}`;
        return [path, `${path}/status`];
      }),
    ]),
  ];
  return weddingsApi(me, { ...Object.fromEntries(paths.map((path) => [path, all])), ...routes });
}
