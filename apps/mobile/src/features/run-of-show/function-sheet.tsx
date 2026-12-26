import { useState, type ReactNode } from "react";

import { View } from "react-native";

import { useTakeProgramme } from "@ampm/api-client";
import type { Cue, FunctionRunOfShow } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { CueTarget } from "./cue-form";
import { cueDoors } from "./cue-doors";
import { CueHeader, CueRow } from "./cue-row";
import { countLine } from "./live.format";
import { crewWords, yourVersion } from "./run-of-show.format";
import { useIsTheirs } from "./use-is-theirs";
import type { LivePresses } from "./use-live-presses";
import type { RunOfShowPermissions } from "./use-run-of-show-permissions";

/** Which sheet is open, and on what. */
export type OpenSheet =
  | { readonly sheet: "cue"; readonly target: CueTarget }
  | { readonly sheet: "remove"; readonly target: Cue }
  | { readonly sheet: "skip"; readonly target: Cue }
  | { readonly sheet: "shift"; readonly target: FunctionRunOfShow }
  | { readonly sheet: "send"; readonly target: FunctionRunOfShow };

export interface FunctionSheetProps {
  readonly projectId: string;
  readonly entry: FunctionRunOfShow;
  readonly may: RunOfShowPermissions;
  readonly now: Date;
  readonly open: (sheet: OpenSheet) => void;
  /** What is pressed on the night; nothing is while the function is still to come. */
  readonly presses: LivePresses | null;
  /** How wide it stands beside what is on its left. */
  readonly className?: string | undefined;
}

/** Put the programme's lines on the sheet, for as long as some are not there. */
function TakeProgramme({ projectId, entry }: Pick<FunctionSheetProps, "projectId" | "entry">) {
  const take = useTakeProgramme(projectId);
  const change = useSheetChange(() => undefined);
  const { programmeLeft: left, function: fn } = entry;
  if (left === 0) return null;
  const onPress = (): void => {
    if (take.isPending) return;
    change(take, fn.id, () => ({ title: "The programme is on the sheet", tone: "success" }));
  };
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="list-checks"
      loading={take.isPending}
      onPress={onPress}
      testID="cues-from-programme"
    >
      {left === 1 ? "Add the line from the programme" : `Add ${left} lines from the programme`}
    </Button>
  );
}

function SheetButtons({ projectId, entry, open }: FunctionSheetProps) {
  const { function: fn, cues } = entry;
  const isComing = (cues ?? []).some(({ status }) => status === "pending");
  return (
    <Row gap={2.5} wrap className="pt-2">
      <Button
        variant="secondary"
        size="sm"
        icon="plus"
        onPress={() => open({ sheet: "cue", target: { function: fn, cue: "new" } })}
        testID="cue-add"
      >
        Add a moment
      </Button>
      {isComing ? (
        <Button
          variant="secondary"
          size="sm"
          icon="clock"
          onPress={() => open({ sheet: "shift", target: entry })}
          testID="cues-shift"
        >
          Move the times
        </Button>
      ) : null}
      <TakeProgramme projectId={projectId} entry={entry} />
    </Row>
  );
}

interface MomentsProps {
  readonly standing: string;
  readonly empty: string;
  readonly isEmpty: boolean;
  readonly isOnTheNight?: boolean | undefined;
  readonly children: ReactNode;
}

function Moments({ standing, empty, isEmpty, isOnTheNight = false, children }: MomentsProps) {
  return (
    <>
      <Text tone="muted">{standing}</Text>
      {isEmpty ? (
        <Text>{empty}</Text>
      ) : (
        <View>
          <CueHeader isOnTheNight={isOnTheNight} />
          {children}
        </View>
      )}
    </>
  );
}

/** What stands where no moment does, by what the reader could do about it. */
function nothingYet({ entry, may }: Pick<FunctionSheetProps, "entry" | "may">): string {
  if (may.isVendorsOnly) return "No moment stands for a vendor yet.";
  if (!may.canWrite) return "Nothing is written down yet.";
  const first = entry.programmeLeft > 0 ? "Start with the programme, or add" : "Add";
  return `Nothing is written down yet. ${first} the first moment.`;
}

/** The sheet for whoever works on it: a moment unfolds to what can be done with it. */
function Written(props: FunctionSheetProps) {
  const { entry, now } = props;
  const { function: fn } = entry;
  const cues = entry.cues ?? [];
  const isTheirs = useIsTheirs();
  const [openId, setOpenId] = useState<string | null>(null);
  const doorsOf = (cue: Cue) => {
    const buttons = cueDoors(props, cue, isTheirs(cue));
    if (buttons.length === 0) return undefined;
    const isOpen = openId === cue.id;
    return { isOpen, onToggle: () => setOpenId(isOpen ? null : cue.id), buttons };
  };
  const standing = entry.isLive ? countLine(cues) : crewWords(entry, now);
  return (
    <Moments
      standing={standing}
      empty={nothingYet(props)}
      isEmpty={cues.length === 0}
      isOnTheNight={entry.isLive}
    >
      {cues.map((cue) => (
        <CueRow
          key={cue.id}
          {...{ cue, now, function: fn }}
          isTheirs={isTheirs(cue)}
          isOnTheNight={entry.isLive}
          doors={doorsOf(cue)}
        />
      ))}
    </Moments>
  );
}

/** What the crew was sent, for whoever does not work on the sheet. */
function Sent({ entry, now }: FunctionSheetProps) {
  const cues = entry.sent?.cues ?? [];
  const isTheirs = useIsTheirs();
  return (
    <Moments standing={yourVersion(entry, now)} empty="" isEmpty={cues.length === 0}>
      {cues.map((cue) => (
        <CueRow key={cue.id} {...{ cue, now, function: entry.function }} isTheirs={isTheirs(cue)} />
      ))}
    </Moments>
  );
}

/**
 * One function's run of show (Admin-RunOfShow, TW-73): the sheet for those who write it, and the version they were sent
 * for everybody else until the function begins.
 *
 *   <FunctionSheet projectId={projectId} entry={entry} may={may} now={now} open={setSheet} />
 */
export function FunctionSheet(props: FunctionSheetProps) {
  const { entry, may } = props;
  return (
    <Panel title="What happens when" className={props.className} testID="run-of-show-sheet">
      {entry.cues === null ? <Sent {...props} /> : <Written {...props} />}
      {may.canWrite ? <SheetButtons {...props} /> : null}
    </Panel>
  );
}
