import { View } from "react-native";

import { shortDayOfWeek, type ClientFunction } from "@ampm/core";
import { spacingPx } from "@ampm/tokens";
import { FunctionArch, ScrollRow, Text, useBreakpoint } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";

import { functionSpoken } from "./own-wedding.format";

/** Four across a phone (Main): 81 by 120 on the board, and never too narrow for a name. */
const ACROSS = 4;
const GAP = spacingPx["2.5"];
const GUTTERS = 2 * spacingPx["4.5"];
const NARROWEST = 76;
const WIDEST = 104;
const HEIGHT = 120;
/** With a name of two lines in one of them. */
const TALL = 140;
/** A letter of the name, in the tile's 14 bold, and the space kept beside it. */
const LETTER = 8.4;
const SIDES = 10;

const fits = (words: string, width: number): boolean => words.length * LETTER + SIDES <= width;

/** A tile as wide as its share of the row, or as the longest word of the name needs. */
function widthOf(name: string, share: number): number {
  const longest = Math.max(...name.split(/\s+/).map((word) => word.length));
  return Math.max(share, longest * LETTER + SIDES);
}

function FunctionTile({
  fn,
  width,
  height,
}: {
  readonly fn: ClientFunction;
  readonly width: number;
  readonly height: number;
}) {
  const [weekday, day] = shortDayOfWeek(fn.functionDate).split(" ");
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={functionSpoken(fn)}>
      <FunctionArch
        of={functionLook(fn.type).colour}
        width={width}
        height={height}
        testID={`function-tile-${fn.id}`}
      >
        <Text weight="semibold" className="text-sm" maxFontSizeMultiplier={1.1}>
          {weekday}
        </Text>
        <Text variant="heading" accessibilityRole="none" maxFontSizeMultiplier={1.1}>
          {day}
        </Text>
        <Text
          weight="bold"
          align="center"
          numberOfLines={2}
          className="text-sm"
          maxFontSizeMultiplier={1.1}
        >
          {fn.name}
        </Text>
      </FunctionArch>
    </View>
  );
}

/**
 * The functions across a phone's home (Main), each an arch in its own colour with its day and its name.
 * More than four, or a longer name, and the row scrolls.
 *
 *   <FunctionTiles functions={standingFunctions(items)} />
 */
export function FunctionTiles({ functions }: { readonly functions: readonly ClientFunction[] }) {
  const { width } = useBreakpoint();
  const room = (width - GUTTERS - (ACROSS - 1) * GAP) / ACROSS;
  const share = Math.min(WIDEST, Math.max(NARROWEST, room));
  const hasTwoLines = functions.some(({ name }) => !fits(name, widthOf(name, share)));
  return (
    <ScrollRow
      bleeds
      accessibilityLabel="Your functions"
      contentClassName="gap-2.5"
      testID="function-tiles"
    >
      {functions.map((fn) => (
        <FunctionTile
          key={fn.id}
          fn={fn}
          width={widthOf(fn.name, share)}
          height={hasTwoLines ? TALL : HEIGHT}
        />
      ))}
    </ScrollRow>
  );
}
