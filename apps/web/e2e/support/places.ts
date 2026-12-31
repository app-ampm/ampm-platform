import { z } from "zod";

import { staffCall } from "./local-api";

const place = z.object({
  id: z.string(),
  slug: z.string(),
  status: z.string(),
  publicVisible: z.boolean(),
});
const places = z.object({ data: z.object({ items: z.array(place) }) });

/** A place with a page on the site for as long as a test needs it. */
export interface ShownPlace {
  readonly address: string;
  /** Leaves the place as it was before. */
  readonly putBack: () => Promise<void>;
}

const showOnSite = (id: string, publicVisible: boolean): Promise<unknown> =>
  staffCall(`/hotels-admin/destinations/${id}`, z.unknown(), {
    method: "PATCH",
    body: { publicVisible },
  });

/** Puts the first of AMPM's places on the site, as the team does with "Show it on the website". */
export async function showPlace(): Promise<ShownPlace> {
  const { items } = (await staffCall("/hotels-admin/destinations", places)).data;
  const shown = items.find(({ status }) => status === "active");
  if (!shown) throw new Error("There is no place to show: run pnpm --filter api db:seed");
  if (!shown.publicVisible) await showOnSite(shown.id, true);
  return {
    address: `/destinations/${shown.slug}`,
    putBack: async () => {
      if (!shown.publicVisible) await showOnSite(shown.id, false);
    },
  };
}
