import { useState, type ReactNode } from "react";

import { View } from "react-native";

import { useMe, useTakeProgramme } from "@ampm/api-client";
import type { Cue, FunctionRunOfShow, SentCue } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { CueTarget } from "./cue-form";
import { CueHeader, CueRow } from "./cue-row";
import { crewWords, yourVersion } from "./run-of-show.format";
import type { RunOfShowPermissions } from "./use-run-of-show-permissions";

/** Which sheet is open, and on what. */
export type OpenSheet =
  | { readonly sheet: "cue"; readonly target: CueTarget }
  | { readonly sheet: "remove"; readonly target: Cue }
  | { readonly sheet: "shift"; readonly target: FunctionRunOfShow }
  | { readonly sheet: "send"; readonly target: FunctionRunOfShow };

export interface FunctionSheetProps {
  readonly projectId: string;
  readonly entry: FunctionRunOfShow;
  readonly may: RunOfShowPermissions;
  readonly now: Date;
  readonly open: (sheet: OpenSheet) => void;
}

/** Whether the reader is the one who calls a moment. */
function useIsTheirs(): (cue: SentCue) => boolean {
  const userId = useMe().data?.principal.userId;
  return ({ caller }) => caller?.userId !== undefined && caller?.userId === userId;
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
  readonly children: ReactNode;
}

function Moments({ standing, empty, isEmpty, children }: MomentsProps) {
  return (
    <>
      <Text tone="muted">{standing}</Text>
      {isEmpty ? (
        <Text>{empty}</Text>
      ) : (
        <View>
          <CueHeader />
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
  const { entry, may, now, open } = props;
  const { function: fn } = entry;
  const cues = entry.cues ?? [];
  const isTheirs = useIsTheirs();
  const [openId, setOpenId] = useState<string | null>(null);
  const doorsOf = (cue: Cue) =>
    may.canChange || may.canRemove
      ? {
          isOpen: openId === cue.id,
          onToggle: () => setOpenId(openId === cue.id ? null : cue.id),
          onChange: may.canChange
            ? () => open({ sheet: "cue", target: { function: fn, cue } })
            : undefined,
          onRemove: may.canRemove ? () => open({ sheet: "remove", target: cue }) : undefined,
        }
      : undefined;
  return (
    <Moments standing={crewWords(entry, now)} empty={nothingYet(props)} isEmpty={cues.length === 0}>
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
 * One function's run of show (Admin-RunOfShow, TW-73): the sheet for those who write it, and the version they were sent
 * for everybody else until the function begins.
 *
 *   <FunctionSheet projectId={projectId} entry={entry} may={may} now={now} open={setSheet} />
 */
export function FunctionSheet(props: FunctionSheetProps) {
  const { entry, may } = props;
  return (
    <Panel title="What happens when" className="lg:flex-1" testID="run-of-show-sheet">
      {entry.cues === null ? <Sent {...props} /> : <Written {...props} />}
      {may.canWrite ? <SheetButtons {...props} /> : null}
    </Panel>
  );
}
