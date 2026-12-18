import { Injectable } from "@nestjs/common";
import { errors, type PublicDestinationsResponse, type PublicDestinationView } from "@ampm/core";

import { MediaService } from "../media/media.service.js";
import { PublicDestinationsRepository } from "./public-destinations.repository.js";

/**
 * The public website's destinations (PUB-04, W8 slice 8a-1, D-241): the grid of every public destination
 * and one destination's page with the hotels shown there. No principal: anyone may read what the team
 * marked public. A showcase hotel's cover is its first clean, rights-cleared photo marked public, signed
 * for 15 minutes through Module N; the site re-reads every 5 minutes, so a cached page never holds a dead
 * link.
 */
@Injectable()
export class PublicDestinationsService {
  constructor(
    private readonly repo: PublicDestinationsRepository,
    private readonly media: MediaService,
  ) {}

  async list(): Promise<PublicDestinationsResponse> {
    return { items: await this.repo.listPublic() };
  }

  /** A destination that is not public is the same 404 as one that does not exist (security.md). */
  async page(slug: string): Promise<PublicDestinationView> {
    const destination = await this.repo.findPublicBySlug(slug);
    if (!destination) throw errors.notFound();
    const hotels = await this.repo.showcaseHotels(destination.id);
    const covers = await this.media.clientCovers(
      "hotel",
      hotels.map((hotel) => hotel.id),
      "public",
    );
    return {
      slug: destination.slug,
      name: destination.name,
      region: destination.region,
      state: destination.state,
      description: destination.description,
      bestSeason: destination.bestSeason,
      gettingThere: destination.gettingThere,
      hotels: hotels.map((hotel) => ({ name: hotel.name, coverUrl: covers.get(hotel.id) ?? null })),
    };
  }
}
