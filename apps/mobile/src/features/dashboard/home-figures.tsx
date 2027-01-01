import { Pressable, View } from "react-native";

import {
  cn,
  focusRingStyles,
  pagePress,
  pressableRowStyles,
  Text,
  useBreakpoint,
  useLayoutAt,
} from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { evenRows, type HomeFigure } from "./team-home.format";

/** So many have room for their words beside the number; more have them under it. */
const MOST_BESIDE = 4;

interface FigureProps {
  readonly figure: HomeFigure;
  /** The first of its line has no rule before it, and starts where the page does. */
  readonly isFirst: boolean;
  /** At a desk with few figures: the words stand beside a larger number. */
  readonly isBeside?: boolean | undefined;
}

function Figure({ figure, isFirst, isBeside = false }: FigureProps) {
  const link = usePageLink();
  const { key, count, label, note, isLate = false, href } = figure;
  return (
    <Pressable
      {...pagePress(link(href))}
      accessibilityLabel={`${label}: ${count}. ${note}`}
      className={cn(
        "min-h-touch min-w-0 flex-1 py-3.5",
        isFirst ? "pr-3" : "border-l border-subtle px-3.5",
        isBeside && "flex-row items-center gap-4.5 py-6 xl:px-6",
        isBeside && isFirst && "xl:pl-0",
        pressableRowStyles,
        focusRingStyles,
      )}
      testID={`home-figure-${key}`}
    >
      <Text
        variant="stat"
        accessibilityRole="none"
        className={cn("font-display tabular-nums", isBeside ? "text-6xl" : "text-4xl lg:text-5xl")}
      >
        {count}
      </Text>
      <View className="min-w-0 shrink">
        <Text weight="semibold" className="text-sm">
          {label}
        </Text>
        <Text tone={isLate ? "alert" : "muted"} className="text-xs md:text-sm">
          {note}
        </Text>
      </View>
    </Pressable>
  );
}

/** How many stand side by side: three on a phone, four from 768. From 1024 they are one line. */
function useMostInRow(count: number): number {
  const isTablet = useBreakpoint().atLeast("md");
  if (useLayoutAt("lg")) return count;
  return isTablet ? 4 : 3;
}

/**
 * How the lists a person looks after stand, each a number that opens its list (ADashboard): in one line between two
 * rules at a desk, in as many lines as they need where the window is narrow. One at nought stays, so that the line
 * keeps its shape.
 *
 *   <HomeFigures figures={homeFigures(facts, false)} />
 */
export function HomeFigures({ figures }: { readonly figures: readonly HomeFigure[] }) {
  const isWide = useLayoutAt("lg");
  const rows = evenRows(figures, useMostInRow(figures.length));
  if (figures.length === 0) return null;
  return (
    <View className="border-b border-subtle" testID="home-figures">
      {rows.map((row) => (
        <View key={row[0]?.key} className="flex-row border-t border-subtle">
          {row.map((figure, index) => (
            <Figure
              key={figure.key}
              figure={figure}
              isFirst={index === 0}
              isBeside={isWide && figures.length <= MOST_BESIDE}
            />
          ))}
        </View>
      ))}
    </View>
  );
}
