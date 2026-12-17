import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";

/** The most matches one search ranks; the catalogue is a few hundred hotels (architecture §4 row 14). */
export const MAX_SEARCH_MATCHES = 1000;

/** One hotel a search matched, best first. */
export interface RankedHotel {
  readonly hotelId: string;
  readonly rank: number;
}

/**
 * `%`, `_` and `\` are wildcards to LIKE; escaped, the client's text matches only itself.
 *
 * @example
 * likePattern("50% off"); // "%50\\% off%"
 */
export function likePattern(text: string): string {
  return `%${text.toLowerCase().replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

/**
 * The hotel search view (`hotel_search`, a raw SQL migration; W5 slice 5a, D-224): what a search
 * matches and how it ranks, whether the view is behind its sources, and its rebuild. It knows nothing
 * of reach: the caller narrows the ranked ids by the principal's catalogue scope.
 */
@Injectable()
export class HotelSearchRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Hotels whose words match the text (full text, stemmed, every word), or whose name, destination,
   * locality, venues or cuisines contain it; the name weighs most. Only when nothing matches so does a
   * near spelling count (trigram word similarity, "udaypur" finds Udaipur), so a precise search is never
   * diluted by look-alikes.
   */
  async match(text: string): Promise<RankedHotel[]> {
    const pattern = likePattern(text);
    const rows = await this.prisma.$queryRaw<{ hotel_id: string; rank: number }[]>`
      WITH q AS (
        SELECT websearch_to_tsquery('english', ${text}) AS ts, lower(${text}) AS words, ${pattern} AS pattern
      ),
      exact AS (
        SELECT s.hotel_id,
          ts_rank_cd(s.document, q.ts) + word_similarity(q.words, s.name_key)
            + CASE WHEN s.name_key LIKE q.pattern THEN 1 ELSE 0 END AS rank
        FROM hotel_search s, q
        WHERE s.document @@ q.ts OR s.haystack LIKE q.pattern
      ),
      near AS (
        SELECT s.hotel_id, word_similarity(q.words, s.haystack) AS rank
        FROM hotel_search s, q
        WHERE NOT EXISTS (SELECT 1 FROM exact) AND q.words <% s.haystack
      )
      SELECT hotel_id::text, rank::float8 AS rank FROM (SELECT * FROM exact UNION ALL SELECT * FROM near) m
      ORDER BY rank DESC, hotel_id
      LIMIT ${MAX_SEARCH_MATCHES}`;
    return rows.map((row) => ({ hotelId: row.hotel_id, rank: row.rank }));
  }

  /**
   * Whether a hotel, venue or destination changed after the view was built: the sources' newest
   * `updated_at` against the one the view was built from (`source_stamp`), both Prisma's clock. A write
   * through Prisma always moves `updated_at`, soft deletes included; an empty view is behind any hotel.
   */
  async isStale(): Promise<boolean> {
    const rows = await this.prisma.$queryRaw<{ stale: boolean }[]>`
      SELECT CASE
        WHEN NOT EXISTS (SELECT 1 FROM hotel_search)
          THEN EXISTS (SELECT 1 FROM hotels WHERE deleted_at IS NULL)
        ELSE coalesce(
          GREATEST(
            (SELECT max(updated_at) FROM hotels),
            (SELECT max(updated_at) FROM hotel_venues),
            (SELECT max(updated_at) FROM destinations)
          ) > (SELECT max(source_stamp) FROM hotel_search),
          false
        )
      END AS stale`;
    return rows[0]?.stale ?? false;
  }

  /** Rebuilds the view without blocking readers; a second rebuild waits for the first. */
  async refresh(): Promise<void> {
    await this.prisma.$executeRaw`REFRESH MATERIALIZED VIEW CONCURRENTLY hotel_search`;
  }
}
