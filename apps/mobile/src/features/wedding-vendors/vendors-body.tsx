import type { VendorOptionItem, WeddingProjectStaffView } from "@ampm/core";
import { Icon, Row, Stack, Text, useLayoutAt } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { useWeddingPrices } from "@/features/vendor-prices/use-wedding-prices";

import type { AddVendorsTarget } from "./add-vendors-sheet";
import { ChosenCard } from "./chosen-card";
import { GoneOptions } from "./gone-options";
import { KindTiles } from "./kind-tiles";
import { OptionGroup } from "./option-group";
import type { OptionPrices } from "./option-table";
import type { ShownKind } from "./use-shown-kind";
import { useVendorOptionPermissions } from "./use-vendor-option-permissions";
import { chosenOf } from "./vendor-kinds.format";
import { familySees, isGone } from "./vendor-options.format";
import { WorkPictures } from "./work-pictures";

export interface VendorsBodyProps {
  readonly wedding: WeddingProjectStaffView;
  readonly options: readonly VendorOptionItem[];
  readonly kinds: ShownKind;
  readonly onAdd: (target: AddVendorsTarget) => void;
}

/** What the family has of all this; and what a lock over a column, or a box on a phone, means for who has one. */
function WhoSees({ readsCosts }: { readonly readsCosts: boolean }) {
  const isTable = useLayoutAt("md");
  return (
    <Stack gap={1.5}>
      {readsCosts ? (
        <Row gap={2}>
          <Icon name="lock" size="sm" tone="accent" />
          <Text tone="muted" className="min-w-0 flex-1 text-md">
            {`What ${isTable ? "has a lock" : "is boxed"} is ours. Families never see it.`}
          </Text>
        </Row>
      ) : null}
      <Text tone="muted" className="text-md">{`Families see ${familySees(readsCosts)}`}</Text>
    </Stack>
  );
}

type KindsProps = Omit<VendorsBodyProps, "options"> & { readonly prices: OptionPrices | null };

/** The kinds on show, those offered for each under its name, and what the family gets of them. */
function KindList({ wedding, kinds: { shownGroups }, prices, onAdd }: KindsProps) {
  const { canOffer } = useVendorOptionPermissions(wedding);
  return (
    <Stack gap={9} className="lg:gap-12">
      {shownGroups.map((group) => (
        <OptionGroup
          key={group.category.id}
          projectId={wedding.id}
          group={group}
          prices={prices}
          onAdd={canOffer ? () => onAdd({ categoryId: group.category.id }) : undefined}
        />
      ))}
      <WhoSees readsCosts={prices?.readsCosts ?? false} />
    </Stack>
  );
}

/** The kinds of work on show; one the family has chosen for, with that vendor's work over it and its card beside it. */
function Kinds(props: KindsProps) {
  const { wedding, kinds, prices } = props;
  const options = kinds.shownGroups[0]?.options ?? [];
  const chosen = kinds.hasChosenCard ? chosenOf(options) : undefined;
  if (!chosen) return <KindList {...props} />;
  return (
    <PageColumns
      look="close"
      ratio={2}
      at="xl"
      main={
        <Stack gap={6}>
          <WorkPictures
            vendor={chosen.vendor}
            caption={`From the one they chose, ${chosen.vendor.name}`}
          />
          <KindList {...props} />
        </Stack>
      }
      side={
        <ChosenCard
          projectId={wedding.id}
          chosen={chosen}
          options={options}
          figures={prices?.figuresOf(chosen.id)}
        />
      }
    />
  );
}

/**
 * The wedding's vendors: a tile for each kind of work, those offered for the one on show, and those that are gone.
 *
 *   <VendorsBody wedding={wedding} options={options} kinds={kinds} onAdd={setAdding} />
 */
export function VendorsBody({ wedding, options, kinds, onAdd }: VendorsBodyProps) {
  const { readsPrices, readsQuotes, figuresOf } = useWeddingPrices(wedding);
  const prices = readsPrices ? { readsCosts: readsQuotes, figuresOf } : null;
  const { groups, shown, onShow } = kinds;
  return (
    <Stack gap={6} className="lg:gap-9">
      {groups.length > 1 ? <KindTiles groups={groups} shown={shown} onShow={onShow} /> : null}
      <Kinds {...{ wedding, kinds, prices, onAdd }} />
      <GoneOptions projectId={wedding.id} options={options.filter(isGone)} />
    </Stack>
  );
}
