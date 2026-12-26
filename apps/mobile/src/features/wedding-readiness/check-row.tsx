import { useMarkCheck } from "@ampm/api-client";
import type { ReadinessCheck } from "@ampm/core";
import { Button, Checkbox, ListItem, Row, Stack, StatusChip, Text } from "@ampm/ui";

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
  return (
    <Row gap={2} wrap className="pb-3 pl-14" testID={`check-${check.id}-doors`}>
      {all.map(({ key, label, onPress }) =>
        onPress ? (
          <Button
            key={key}
            size="sm"
            variant="secondary"
            onPress={onPress}
            testID={`check-${check.id}-${key}`}
          >
            {label}
          </Button>
        ) : null,
      )}
    </Row>
  );
}

/**
 * One check: a box to mark it done in place, and the rest of the line shows what else can be done about it.
 *
 *   <CheckRow projectId={projectId} check={check} now={now} may={may} isOpen={isOpen} onToggle={toggle} doors={doors} />
 */
export function CheckRow(props: CheckRowProps) {
  const { projectId, check, now, may, isOpen, onToggle } = props;
  const said = [
    check.blockedReason ? `Stuck: ${check.blockedReason}` : null,
    exceptionLine(check.exception, now),
  ].filter((line) => line !== null);
  const markers = checkMarkers(check, now);
  return (
    <Stack className="border-t border-subtle" testID={`check-${check.id}`}>
      <Row gap={1}>
        <DoneBox projectId={projectId} check={check} may={may} />
        <ListItem
          tone="plain"
          title={check.title}
          titleLines={3}
          subtitle={checkFacts(check, now)}
          trailing={
            markers.length > 0 ? (
              <Row gap={1.5} wrap className="shrink justify-end">
                {markers.map(({ key, ...chip }) => (
                  <StatusChip key={key} size="sm" {...chip} />
                ))}
              </Row>
            ) : undefined
          }
          onPress={may.canMark ? onToggle : undefined}
          aria-expanded={may.canMark ? isOpen : undefined}
          className="min-w-0 flex-1 border-t-0"
          testID={`check-${check.id}-open`}
        />
      </Row>
      {said.map((line) => (
        <Text key={line} className="pb-2 pl-14 text-md">
          {line}
        </Text>
      ))}
      {isOpen ? <Doors {...props} /> : null}
    </Stack>
  );
}
