import type { ReactNode } from "react";
import { View } from "react-native";

import { useLayoutAt } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";

/** Everything beside the function in hand: each is null, or draws nothing, for whoever has no part in it. */
export interface ConsoleParts {
  readonly duty: ReactNode;
  readonly door: ReactNode;
  readonly incidents: ReactNode;
  readonly roster: ReactNode;
  readonly arriving: ReactNode;
  readonly today: ReactNode;
}

export interface ConsoleLayoutProps extends ConsoleParts {
  /** The function in hand: what is now, or how long until the next. Null once every one is over. */
  readonly hand: ReactNode;
  /** What happens when at it, while it goes on. */
  readonly sheet: ReactNode;
}

/**
 * The console's parts in their places: in two columns at a desk (ALive), and one under another on a phone, what is wrong
 * before the numbers and the sheet (AmLive).
 *
 *   <ConsoleLayout {...parts} hand={<LivePanel … />} sheet={<Section title="Tonight">…</Section>} />
 */
export function ConsoleLayout(props: ConsoleLayoutProps) {
  const { hand, sheet, duty, door, incidents, roster, arriving, today } = props;
  const isDesk = useLayoutAt("lg");
  if (!isDesk) {
    return (
      <View className="gap-7 md:gap-9">
        {hand}
        {duty}
        {incidents}
        {door}
        {sheet}
        {roster}
        {arriving}
        {today}
      </View>
    );
  }
  // With no function left to look after, what is still to fix stands first.
  return (
    <PageColumns
      look="close"
      ratio={1.35}
      main={
        <>
          {hand ?? incidents}
          {sheet}
          {today}
        </>
      }
      side={
        <>
          {duty}
          {door}
          {hand ? incidents : null}
          {roster}
          {arriving}
        </>
      }
    />
  );
}
