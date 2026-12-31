import type { ArtistBooking, Money } from "@ampm/core";
import { InternalPanel, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { feeWords } from "./production.format";

export interface FeesPanelProps {
  readonly acts: readonly ArtistBooking[];
  /** RESTRICTED-FINANCE: what each act is paid, by its id. */
  readonly fees: ReadonlyMap<string, Money>;
}

/** The act by its name, and who performs it where the two differ. */
const nameOf = ({ performance, artistName, vendor }: ArtistBooking): string =>
  artistName ?? vendor?.name ?? performance;

/**
 * What AMPM pays each act (AProduction), for whoever reads its costs: the page asks for the fees only then.
 *
 *   {fees ? <FeesPanel acts={acts} fees={fees} /> : null}
 */
export function FeesPanel({ acts, fees }: FeesPanelProps) {
  const hasAny = acts.some(({ id }) => fees.has(id));
  return (
    <InternalPanel label="What we pay. Only for people who see our costs" testID="production-fees">
      {hasAny ? (
        <FactRows
          isNarrow
          items={acts.map((act) => {
            const fee = fees.get(act.id);
            return { key: act.id, label: nameOf(act), value: fee ? feeWords(fee) : null };
          })}
        />
      ) : (
        <Text className="text-md">Nothing is written down for an act yet.</Text>
      )}
    </InternalPanel>
  );
}

/**
 * How the acts come and go (AProduction's "Travel and rooms"); nothing while nobody has written any of it down.
 *
 *   <TravelPanel acts={acts} />
 */
export function TravelPanel({ acts }: Pick<FeesPanelProps, "acts">) {
  const items = acts.flatMap((act) =>
    act.travel ? [{ key: act.id, label: nameOf(act), value: act.travel }] : [],
  );
  if (items.length === 0) return null;
  return (
    <Panel title="How they travel" testID="production-travel">
      <FactRows isNarrow items={items} />
    </Panel>
  );
}
