import { Pressable, View } from "react-native";

import { useMarkCheck, useMe } from "@ampm/api-client";
import type { ReadinessCheck } from "@ampm/core";
import { Checkbox, cn, focusRingStyles, Icon, pressableRowStyles, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { DoorButtons } from "@/features/wedding-day/door-buttons";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { checkFacts, checkMarkers, exceptionLine } from "./readiness.format";
import { useCheckMoves } from "./use-check-moves";
import type { ReadinessPermissions } from "./use-readiness-permissions";

/** What the reader may open on a check; each left out where it is not theirs. */
export interface CheckDoors {
  readonly onChange: (() => void) | undefined;
  readonly onStuck: (() => void) | undefined;
  readonly onAsk: (() => void) | undefined;
  readonly onAnswer: (() => void) | undefined;
}

export interface CheckRowProps {
  readonly projectId: string;
  readonly check: ReadinessCheck;
  readonly now: Date;
  readonly may: ReadinessPermissions;
  /** Whether what can be done about it shows under it. */
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly doors: CheckDoors;
}

const nothingToSay = (): null => null;

/** The box that marks it done, or opens it again. */
function DoneBox({
  projectId,
  check,
  may: { canMark },
}: Pick<CheckRowProps, "projectId" | "check" | "may">) {
  const mark = useMarkCheck(projectId);
  const change = useSheetChange(() => undefined);
  const { id, title, status, version } = check;
  const isDone = status === "done";
  const onTick = (): void => {
    if (mark.isPending) return;
    const next = { status: isDone ? "pending" : "done", version } as const;
    change(mark, { checkId: id, mark: next }, nothingToSay);
  };
  return (
    <Checkbox
      hideLabel
      label={`Done: ${title}`}
      checked={isDone}
      disabled={!canMark || mark.isPending || status === "not_applicable"}
      onCheckedChange={onTick}
      // The box is in line with the title over the list, and its 44 reach past it.
      className="-ml-2.5 shrink-0"
      testID={`check-${id}-tick`}
    />
  );
}

function Doors({ projectId, check, may, doors }: CheckRowProps) {
  const { canMark, canWrite, canAllow: canLetGo } = may;
  const moves = useCheckMoves({ projectId, check, canMark, canWrite, canLetGo });
  const all = [
    { key: "answer", label: "Answer", onPress: doors.onAnswer },
    { key: "stuck", label: "It’s stuck", onPress: doors.onStuck },
    { key: "ask", label: "Ask for an exception", onPress: doors.onAsk },
    { key: "change", label: "Change", onPress: doors.onChange },
    ...moves,
  ];
  return <DoorButtons doors={all} testID={`check-${check.id}`} className="pb-4 pl-10" />;
}

/** What it is, whose and by when, and what is in its way. */
function Words({ check, lines }: Pick<CheckRowProps, "check"> & { readonly lines: string[] }) {
  return (
    <View className="min-w-0 flex-1 gap-0.5">
      <Text weight="semibold" tone="primary" className="text-md">
        {check.title}
      </Text>
      {lines.map((line) => (
        <Text key={line} className="text-sm">
          {line}
        </Text>
      ))}
    </View>
  );
}

/** Its marks at the end of the line, under one another: most checks have none. */
const Marks = ({ markers }: { readonly markers: ReturnType<typeof checkMarkers> }) => (
  <View className="shrink-0 items-end gap-1">
    {markers.map(({ key, label, tone }) => (
      <StatusMark key={key} label={label} tone={tone} />
    ))}
  </View>
);

const ROW = "min-h-16 min-w-0 flex-1 flex-row items-center gap-4 py-2.5 pl-1.5";

/**
 * One check (AReady): a box to mark it done in place, and the rest of the line shows what else can be done about it.
 *
 *   <CheckRow projectId={projectId} check={check} now={now} may={may} isOpen={isOpen} onToggle={toggle} doors={doors} />
 */
export function CheckRow(props: CheckRowProps) {
  const { projectId, check, now, may, isOpen, onToggle } = props;
  const readerId = useMe().data?.principal.userId;
  const lines = [
    checkFacts(check, now, readerId),
    check.blockedReason ? `Stuck: ${check.blockedReason}` : null,
    exceptionLine(check.exception, now),
  ].filter((line) => line !== null);
  const markers = checkMarkers(check, now);
  const said = [check.title, ...lines, ...markers.map(({ label }) => label)].join(", ");
  const words = (
    <>
      <Words check={check} lines={lines} />
      <Marks markers={markers} />
    </>
  );
  return (
    <View className="border-t border-subtle" testID={`check-${check.id}`}>
      <View className="flex-row items-center">
        <DoneBox projectId={projectId} check={check} may={may} />
        {may.canMark ? (
          <Pressable
            role="button"
            aria-expanded={isOpen}
            accessibilityLabel={said}
            onPress={onToggle}
            className={cn(ROW, pressableRowStyles, focusRingStyles)}
            testID={`check-${check.id}-open`}
          >
            {words}
            <Icon name={isOpen ? "chevron-up" : "chevron-down"} size="sm" tone="accent" />
          </Pressable>
        ) : (
          <View className={ROW}>{words}</View>
        )}
      </View>
      {isOpen ? <Doors {...props} /> : null}
    </View>
  );
}
