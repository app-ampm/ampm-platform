import { Pressable, View } from "react-native";

import { cn, FilterChip, focusRingStyles, ScrollRow, Text, useLayoutAt } from "@ampm/ui";

import { kindStanding } from "./vendor-kinds.format";
import { vendorsCount, type VendorGroup } from "./vendor-options.format";

/** Every kind of work at once. */
export const EVERY_KIND = "all";

export interface KindTilesProps {
  readonly groups: readonly VendorGroup[];
  /** A kind's own id, or `EVERY_KIND`. */
  readonly shown: string;
  readonly onShow: (kind: string) => void;
}

interface Kind {
  readonly id: string;
  readonly name: string;
  readonly standing: string;
  readonly count: number;
}

const kindsOf = (groups: readonly VendorGroup[]): readonly Kind[] => {
  const total = groups.reduce((sum, { options }) => sum + options.length, 0);
  return [
    ...groups.map(({ category, options }) => ({
      id: category.id,
      name: category.name,
      standing: kindStanding({ options }),
      count: options.length,
    })),
    { id: EVERY_KIND, name: "Everyone", standing: vendorsCount(total), count: total },
  ];
};

interface TileProps {
  readonly kind: Kind;
  readonly isShown: boolean;
  readonly onPress: () => void;
}

/** A kind of work and where it stands, gold round the one on show. */
function KindTile({ kind: { id, name, standing }, isShown, onPress }: TileProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${standing}`}
      accessibilityState={{ selected: isShown }}
      aria-pressed={isShown}
      onPress={onPress}
      className={cn(
        "min-h-18 min-w-32 flex-1 justify-center rounded border px-4.5 py-4",
        "web:transition-colors web:duration-base web:hover:bg-surface-inset web:motion-reduce:transition-none",
        focusRingStyles,
        isShown ? "border-brand bg-surface-inset" : "border-subtle",
      )}
      testID={`wedding-vendors-chip-${id}`}
    >
      <Text weight="semibold" tone="primary" className="text-md">
        {name}
      </Text>
      <Text tone={isShown ? "accent" : "muted"} className="text-sm">
        {standing}
      </Text>
    </Pressable>
  );
}

/**
 * What the wedding's vendors do, each a tile with where it stands (AVendors) and a press away; on a phone chips that
 * roll sideways, with how many are offered for each (AmVendors).
 *
 *   <KindTiles groups={groups} shown={shown} onShow={setShown} />
 */
export function KindTiles({ groups, shown, onShow }: KindTilesProps) {
  const isWide = useLayoutAt("md");
  const kinds = kindsOf(groups);
  if (isWide) {
    return (
      <View
        role="group"
        accessibilityLabel="What they do"
        className="flex-row flex-wrap gap-2.5"
        testID="wedding-vendors-chips"
      >
        {kinds.map((kind) => (
          <KindTile
            key={kind.id}
            kind={kind}
            isShown={kind.id === shown}
            onPress={() => onShow(kind.id)}
          />
        ))}
      </View>
    );
  }
  return (
    <ScrollRow
      bleeds
      contentClassName="gap-2"
      accessibilityLabel="What they do"
      testID="wedding-vendors-chips"
    >
      {kinds.map(({ id, name, count }) => (
        <FilterChip
          key={id}
          label={name}
          count={count}
          selected={id === shown}
          onPress={() => onShow(id)}
          testID={`wedding-vendors-chip-${id}`}
        />
      ))}
    </ScrollRow>
  );
}
