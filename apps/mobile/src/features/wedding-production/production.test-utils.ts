import type {
  ArtistBooking,
  FunctionProduction,
  MeResponse,
  ProductionItem,
  WeddingProduction,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import {
  haldi,
  HALDI_ID,
  sangeet,
  SANGEET_ID,
  KABIR_ID,
} from "../wedding-readiness/readiness.test-utils";
import {
  PRIYA_ID,
  WEDDING_ID,
  weddingsApi,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

/*
 * Test helpers for who performs at a wedding and what its stages need (D-405), with the API that answers for them.
 * Tests only; every name is made up. The Sangeet of `sangeet` is on 13 February 2027 at half past seven.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000070${suffix}`;

export const PRODUCTION = `/projects-admin/weddings/${WEDDING_ID}/production`;
export const SOUND_CHECK = { id: id("0301"), title: "Sound check" };
export const GOLD_SOUND = { optionId: id("0401"), name: "Gold Sound", category: "Sound and light" };

export const actFixture = (overrides: Partial<ArtistBooking> = {}): ArtistBooking => ({
  id: id("0101"),
  performance: "Sangeet set",
  artistName: "DJ Ravi",
  vendor: { optionId: GOLD_SOUND.optionId, name: GOLD_SOUND.name },
  // 21:00 to 00:30 in India.
  startsAt: "2027-02-13T15:30:00.000Z",
  endsAt: "2027-02-13T19:00:00.000Z",
  status: "confirmed",
  hospitality: "Room 104, dinner for four",
  travel: null,
  files: [
    {
      id: id("0501"),
      title: "Ravi rider",
      mimeType: "application/pdf",
      isRider: true,
      addedAt: "2027-02-01T05:00:00.000Z",
    },
  ],
  version: 2,
  ...overrides,
});
export const DJ = actFixture();
export const DHOL = actFixture({
  id: id("0102"),
  performance: "Dhol for the entry",
  artistName: null,
  vendor: null,
  startsAt: null,
  endsAt: null,
  status: "enquiry",
  hospitality: null,
  files: [],
  version: 1,
});

export const thingFixture = (overrides: Partial<ProductionItem> = {}): ProductionItem => ({
  id: id("0201"),
  category: "sound",
  description: "Cordless microphones",
  quantity: 4,
  status: "delivered",
  owner: { id: PRIYA_ID, name: "Priya Manager" },
  vendor: { optionId: GOLD_SOUND.optionId, name: GOLD_SOUND.name },
  checkId: SOUND_CHECK.id,
  // 16:00 in India.
  readyBy: "2027-02-13T10:30:00.000Z",
  notes: "Two spare batteries each",
  version: 3,
  ...overrides,
});
export const MICS = thingFixture();
export const GENERATOR = thingFixture({
  id: id("0202"),
  category: "power",
  description: "Generator",
  quantity: 1,
  status: "tested",
  owner: null,
  vendor: null,
  checkId: null,
  readyBy: null,
  notes: null,
});

export const productionOf = (
  overrides: Partial<Pick<FunctionProduction, "artists" | "items">> = {},
): FunctionProduction => ({
  function: sangeet(null).function,
  artists: [DJ, DHOL],
  items: [MICS, GENERATOR],
  checks: [SOUND_CHECK],
  ...overrides,
});

export const productionFixture = (
  overrides: Partial<WeddingProduction> = {},
): WeddingProduction => ({
  functions: [
    { function: haldi(null).function, artists: [], items: [], checks: [] },
    productionOf(),
  ],
  people: [
    { id: PRIYA_ID, name: "Priya Manager" },
    { id: KABIR_ID, name: "Kabir Hospitality" },
  ],
  vendors: [GOLD_SOUND],
  ...overrides,
});

const FEES = {
  items: [{ artistId: DJ.id, fee: { minor: 8_500_000, currency: "INR" } }],
};

/** The production and every write on it, which answers with all of it. */
export function productionApi(
  me: MeResponse,
  production: WeddingProduction = productionFixture(),
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  const all: Route = () => ok(production);
  const acts = production.functions.flatMap(({ artists }) => artists);
  const things = production.functions.flatMap(({ items }) => items);
  const paths = [
    PRODUCTION,
    `${PRODUCTION}/artists`,
    `${PRODUCTION}/items`,
    ...acts.flatMap(({ id: actId, files }) => {
      const path = `${PRODUCTION}/artists/${actId}`;
      return [path, `${path}/status`, ...files.map((file) => `${path}/files/${file.id}`)];
    }),
    ...things.flatMap(({ id: itemId }) => {
      const path = `${PRODUCTION}/items/${itemId}`;
      return [path, `${path}/status`];
    }),
  ];
  const fees: Route = () => ok(FEES);
  return weddingsApi(me, {
    ...Object.fromEntries(paths.map((path) => [path, all])),
    [`${PRODUCTION}/artists/fees`]: fees,
    ...Object.fromEntries(acts.map((act) => [`${PRODUCTION}/artists/${act.id}/fee`, fees])),
    ...routes,
  });
}

export { HALDI_ID, SANGEET_ID };
