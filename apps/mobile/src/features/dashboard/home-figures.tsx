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

interface FigureProps {
  readonly figure: HomeFigure;
  /** On a card of its own, where the figures do not stand in one line. */
  readonly isTile: boolean;
}

function Figure({ figure, isTile }: FigureProps) {
  const link = usePageLink();
  const { key, count, label, note, isLate = false, href } = figure;
  return (
    <Pressable
      {...pagePress(link(href))}
      accessibilityLabel={`${label}: ${count}. ${note}`}
      className={cn(
        "min-h-touch min-w-0 flex-1 rounded",
        isTile ? "bg-surface-elevated p-3.5" : "px-3 py-2",
        pressableRowStyles,
        focusRingStyles,
      )}
      testID={`home-figure-${key}`}
    >
      <Text variant="stat" accessibilityRole="none" className="text-3xl tabular-nums">
        {count}
      </Text>
      <Text variant="label">{label}</Text>
      <Text variant="caption" tone={isLate ? "alert" : "muted"}>
        {note}
      </Text>
    </Pressable>
  );
}

/** How many stand side by side: three on a phone, four from 768. From 1024 they are one line. */
function useMostInRow(): number {
  return useBreakpoint().atLeast("md") ? 4 : 3;
}

/**
 * How the lists a person looks after stand, each a number that opens its list: in one line between two rules at a
 * desk, as tiles where the window is narrow.
 *
 *   <HomeFigures figures={homeFigures(facts, false)} />
 */
export function HomeFigures({ figures }: { readonly figures: readonly HomeFigure[] }) {
  const isLine = useLayoutAt("lg");
  const most = useMostInRow();
  if (figures.length === 0) return null;
  if (isLine) {
    return (
      <View className="flex-row gap-2 border-y border-subtle py-3" testID="home-figures">
        {figures.map((figure) => (
          <Figure key={figure.key} figure={figure} isTile={false} />
        ))}
      </View>
    );
  }
  return (
    <View className="gap-2.5" testID="home-figures">
      {evenRows(figures, most).map((row) => (
        <View key={row[0]?.key} className="flex-row gap-2.5">
          {row.map((figure) => (
            <Figure key={figure.key} figure={figure} isTile />
          ))}
        </View>
      ))}
    </View>
  );
}
