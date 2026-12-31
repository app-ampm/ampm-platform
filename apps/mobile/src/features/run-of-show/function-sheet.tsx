import { useState, type ReactNode } from "react";
import { View } from "react-native";

import type { Cue, FunctionRunOfShow } from "@ampm/core";
import { Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import type { CueTarget } from "./cue-form";
import { cueDoors } from "./cue-doors";
import { CueRow } from "./cue-row";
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
}

interface MomentsProps {
  readonly standing: string;
  readonly empty: string;
  readonly isEmpty: boolean;
  readonly children: ReactNode;
}

const Moments = ({ standing, empty, isEmpty, children }: MomentsProps) => (
  <View className="gap-3">
    <Text className="text-sm">{standing}</Text>
    {isEmpty ? <Text>{empty}</Text> : <RowList>{children}</RowList>}
  </View>
);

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
    <Moments standing={standing} empty={nothingYet(props)} isEmpty={cues.length === 0}>
      {cues.map((cue) => (
        <CueRow
          key={cue.id}
          {...{ cue, now, function: fn }}
          isTheirs={isTheirs(cue)}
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
 * What happens when at one function (TW-73): the sheet for those who write it, and the version they were sent for
 * everybody else until the function begins.
 *
 *   <SheetMoments projectId={projectId} entry={entry} may={may} now={now} open={setSheet} presses={null} />
 */
export const SheetMoments = (props: FunctionSheetProps) =>
  props.entry.cues === null ? <Sent {...props} /> : <Written {...props} />;
