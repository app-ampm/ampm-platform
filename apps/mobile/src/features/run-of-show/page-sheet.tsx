import type { ReactNode } from "react";
import { View } from "react-native";

import { useTakeProgramme } from "@ampm/api-client";
import type { DayFunction } from "@ampm/core";
import { Button, functionLook, PhotoHero, Row, Text, useLayoutAt } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { weddingTodayHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { SheetMoments, type FunctionSheetProps } from "./function-sheet";
import { functionTitle } from "./run-of-show.format";

/** The function on its photograph, over what happens at it. */
function SheetPhoto({ fn }: { readonly fn: DayFunction }) {
  const { name, when } = functionTitle(fn);
  return (
    <PhotoHero
      photo={functionLook({ key: fn.typeKey }).photo}
      fade="band"
      className="min-h-40 rounded-md p-5 md:min-h-48 md:rounded-none md:px-7.5"
    >
      <Text tone="primary" className="text-sm">
        {when}
      </Text>
      <Text variant="heading" accessibilityRole="header" className="text-3xl md:text-4xl">
        {name}
      </Text>
    </PhotoHero>
  );
}

export interface PageSheetProps extends FunctionSheetProps {
  /** What the page's top has at other times, under the rows. */
  readonly actions?: ReactNode;
}

/** Put the programme's lines on the sheet, for as long as some are not there. */
function TakeProgramme({ projectId, entry }: Pick<PageSheetProps, "projectId" | "entry">) {
  const size = useLayoutAt("md") ? "sm" : "lg";
  const take = useTakeProgramme(projectId);
  const change = useSheetChange(() => undefined);
  const { programmeLeft: left, function: fn } = entry;
  const onPress = (): void => {
    if (take.isPending) return;
    change(take, fn.id, () => ({ title: "The programme is on the sheet", tone: "success" }));
  };
  return (
    <Button
      variant="secondary"
      size={size}
      loading={take.isPending}
      onPress={onPress}
      testID="cues-from-programme"
    >
      {left === 1 ? "Add the line from the programme" : `Add ${left} lines from the programme`}
    </Button>
  );
}

/** What is done with the sheet as a whole. */
function SheetButtons({ projectId, entry, may, open, actions }: PageSheetProps) {
  const size = useLayoutAt("md") ? "sm" : "lg";
  const isComing = may.canWrite && (entry.cues ?? []).some(({ status }) => status === "pending");
  const isToTake = may.canWrite && entry.programmeLeft > 0;
  if (!actions && !isComing && !isToTake) return null;
  return (
    <Row gap={2.5} wrap align="center">
      {actions}
      {isComing ? (
        <Button
          variant="secondary"
          size={size}
          onPress={() => open({ sheet: "shift", target: entry })}
          testID="cues-shift"
        >
          Move the times
        </Button>
      ) : null}
      {isToTake ? <TakeProgramme projectId={projectId} entry={entry} /> : null}
    </Row>
  );
}

/** The way to the page the day is run from. */
function OpenTheDay({ projectId }: Pick<PageSheetProps, "projectId">) {
  const link = usePageLink();
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-3.5 pt-4.5 md:border-t md:border-subtle md:px-7.5 md:pb-7">
      <Text className="min-w-48 flex-1 text-sm">
        The run of show works without a signal in the app.
      </Text>
      <Button variant="secondary" {...link(weddingTodayHref(projectId))} testID="run-of-show-today">
        Open the day
      </Button>
    </View>
  );
}

/**
 * One function's run of show on its own page (ATasks): its name on a photograph, what happens when, and under it what is
 * done with all of it. On a phone the rows stand on the page.
 *
 *   <PageSheet projectId={projectId} entry={entry} may={may} now={now} open={setSheet} presses={null} />
 */
export function PageSheet(props: PageSheetProps) {
  return (
    <View
      className="md:overflow-hidden md:rounded-md md:bg-surface-elevated"
      testID="run-of-show-sheet"
    >
      <SheetPhoto fn={props.entry.function} />
      <View className="gap-4.5 pt-4.5 md:px-7.5 md:pb-5">
        <SheetMoments {...props} />
        <SheetButtons {...props} />
      </View>
      <OpenTheDay projectId={props.projectId} />
    </View>
  );
}
