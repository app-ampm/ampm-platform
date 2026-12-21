import { Artwork } from "@/components/site/artwork";

/**
 * The small drawing before a venue's name (Hotel-3-Section): a garden for a venue that is outdoors or
 * partly open, a dressed hall otherwise. For sight only: the setting is a question of its own.
 *
 *   <VenueMark setting={row.setting} />
 */
export function VenueMark({ setting }: { readonly setting: string }) {
  const isOpenAir = setting === "outdoor" || setting === "semi_open";
  return <Artwork name={isOpenAir ? "garden" : "wedding"} className="h-13 w-16 shrink-0 rounded" />;
}
