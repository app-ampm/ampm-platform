import { beforeEach, describe, expect, it, vi } from "vitest";

import { rateCardsQueryKey } from "./use-hotel-rates";
import { useDuplicateRateCard, useRetireRateCard } from "./use-rate-card-season";
import { useEnquiryClientPreview, useHotelClientPreview } from "./use-client-preview";

const HOTEL_ID = "0192f1a0-0000-7000-8000-0000000c0002";
const CARD_ID = "0192f1a0-0000-7000-8000-0000000c0003";
const ENQUIRY_ID = "0192f1a0-0000-7000-8000-0000000c0004";

interface Request {
  readonly path: string;
  readonly method: string | undefined;
}

interface Seen {
  mutationFn: ((variables: unknown) => unknown) | null;
  queryFn: ((context: { signal: undefined }) => unknown) | null;
  onSuccess: (() => void) | null;
  readonly invalidated: unknown[];
  readonly requests: Request[];
}

const seen = vi.hoisted((): Seen => ({
  mutationFn: null,
  queryFn: null,
  onSuccess: null,
  invalidated: [],
  requests: [],
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: Pick<Seen, "mutationFn" | "onSuccess">) => {
    seen.mutationFn = options.mutationFn;
    seen.onSuccess = options.onSuccess;
    return {};
  },
  useQuery: (options: Pick<Seen, "queryFn">) => {
    seen.queryFn = options.queryFn;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: ({ queryKey }: { queryKey: unknown }) => {
      seen.invalidated.push(queryKey);
      return Promise.resolve();
    },
  }),
}));

vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: (path: string, init: { method?: string }) =>
      seen.requests.push({ path, method: init.method }),
    get: (path: string) => seen.requests.push({ path, method: "GET" }),
  }),
}));

describe("rate card season and client preview hooks (D-236)", () => {
  beforeEach(() => {
    seen.invalidated.length = 0;
    seen.requests.length = 0;
  });

  it("retires and duplicates through the card's own routes, then refreshes the cards", () => {
    useRetireRateCard(HOTEL_ID);
    seen.mutationFn?.(CARD_ID);
    seen.onSuccess?.();
    useDuplicateRateCard(HOTEL_ID);
    seen.mutationFn?.({ cardId: CARD_ID, body: { name: "Next" } });
    const base = `/hotels-admin/hotels/${HOTEL_ID}/rate-cards/${CARD_ID}`;
    expect(seen.requests).toEqual([
      { path: `${base}/retire`, method: "POST" },
      { path: `${base}/duplicate`, method: "POST" },
    ]);
    expect(seen.invalidated).toEqual([rateCardsQueryKey(HOTEL_ID)]);
  });

  it("reads the hotel and enquiry previews from their staff routes", () => {
    useHotelClientPreview(HOTEL_ID);
    seen.queryFn?.({ signal: undefined });
    useEnquiryClientPreview(ENQUIRY_ID);
    seen.queryFn?.({ signal: undefined });
    expect(seen.requests.map((r) => r.path)).toEqual([
      `/hotels-admin/hotels/${HOTEL_ID}/client-preview`,
      `/consultancy-admin/enquiries/${ENQUIRY_ID}/preview`,
    ]);
  });
});
