import type { ReactNode } from "react";

/** A card the server rendered, with the region the destinations page's filter sorts it by. */
export interface DestinationItem {
  readonly key: string;
  /** The region the team entered, or null: then it shows under All only. */
  readonly region: string | null;
  readonly card: ReactNode;
}

/**
 * Destinations as cards on a paper band: two across on a phone, where an odd last one takes the whole
 * row, three from a tablet. It takes the cards ready made, so the filter that runs in the browser
 * carries none of their drawings.
 *
 *   <DestinationGrid items={destinationItems(destinations)} />
 */
export function DestinationGrid({ items }: { readonly items: readonly DestinationItem[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 xl:gap-6">
      {items.map(({ key, card }) => (
        <li key={key} className="last:odd:col-span-2 md:last:odd:col-span-1">
          {card}
        </li>
      ))}
    </ul>
  );
}
