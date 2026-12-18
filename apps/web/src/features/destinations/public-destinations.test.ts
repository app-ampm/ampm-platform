import { describe, expect, it, vi } from "vitest";

import { env } from "@/env";

import { PUBLIC_DESTINATIONS, UDAIPUR_PAGE } from "./destinations.fixtures";
import {
  DESTINATIONS_REVALIDATE_SECONDS,
  fetchPublicDestination,
  fetchPublicDestinations,
  type DestinationsFetch,
} from "./public-destinations";

function answering(body: unknown, status = 200): DestinationsFetch {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

describe("fetchPublicDestinations (D-241)", () => {
  it("reads the public destinations and lets Next reuse the answer for five minutes", async () => {
    const request = answering({ data: { items: PUBLIC_DESTINATIONS } });
    await expect(fetchPublicDestinations(request)).resolves.toEqual(PUBLIC_DESTINATIONS);
    expect(request).toHaveBeenCalledWith(
      `${env.NEXT_PUBLIC_API_URL}/hotels/public/destinations`,
      expect.objectContaining({ next: { revalidate: DESTINATIONS_REVALIDATE_SECONDS } }),
    );
  });

  it("answers null when the API fails, is unreachable or answers something else", async () => {
    await expect(fetchPublicDestinations(answering({}, 500))).resolves.toBeNull();
    await expect(fetchPublicDestinations(answering({ data: { nope: 1 } }))).resolves.toBeNull();
    const unreachable: DestinationsFetch = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(fetchPublicDestinations(unreachable)).resolves.toBeNull();
  });
});

describe("fetchPublicDestination", () => {
  it("reads one page and makes its covers absolute against the API", async () => {
    const page = {
      ...UDAIPUR_PAGE,
      hotels: [{ name: "Aravalli Lake Resort", coverUrl: "/media/blob?key=a&sig=1" }],
    };
    const request = answering({ data: page });
    const destination = await fetchPublicDestination("udaipur", request);
    expect(request).toHaveBeenCalledWith(
      `${env.NEXT_PUBLIC_API_URL}/hotels/public/destinations/udaipur`,
      expect.anything(),
    );
    expect(destination?.hotels[0]?.coverUrl).toBe(
      `${env.NEXT_PUBLIC_API_URL}/media/blob?key=a&sig=1`,
    );
  });

  it("answers null for a destination that is not public, so the site shows its not-found page", async () => {
    await expect(fetchPublicDestination("hidden", answering({}, 404))).resolves.toBeNull();
    await expect(fetchPublicDestination("Not A Slug", answering({}, 400))).resolves.toBeNull();
  });

  it("throws when the API fails, so the site's error page offers to try again", async () => {
    await expect(fetchPublicDestination("udaipur", answering({}, 503))).rejects.toThrow(/503/);
  });
});
