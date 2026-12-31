import { useMoveIncident } from "@ampm/api-client";
import { isIncidentSerious, type DayContact, type Incident } from "@ampm/core";
import { Row, Stack } from "@ampm/ui";

import { RingButton } from "@/components/ring-button";
import { DayButton } from "@/features/wedding-day/day-button";
import { useThumbSize } from "@/features/wedding-day/use-thumb-size";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { shortName } from "./incidents.format";
import type { IncidentPermissions } from "./use-incident-permissions";
import type { WordsKind } from "./words-sheet";

/** What an incident's buttons open. */
export type IncidentAsk = WordsKind | "give" | "said";

export interface IncidentActionsProps {
  readonly projectId: string;
  readonly incident: Incident;
  /** Whom it goes up to, to ring one of them. */
  readonly seniors: readonly DayContact[];
  readonly may: IncidentPermissions;
  readonly onAsk: (ask: IncidentAsk) => void;
}

const noClose = (): void => undefined;

/** Who sees to it says that they are on it, with one press. */
function OnItButton({ projectId, incident, may }: IncidentActionsProps) {
  const move = useMoveIncident(projectId);
  const change = useSheetChange(noClose);
  const { id: incidentId, holder, status, version } = incident;
  if (holder === null || status === "in_progress" || !may.may(incident, "in_progress")) return null;
  const press = (): void => {
    if (move.isPending) return;
    const given = { status: "in_progress", text: null, version } as const;
    change(move, { incidentId, move: given }, () => null);
  };
  return (
    <DayButton
      variant="secondary"
      icon="check"
      loading={move.isPending}
      onPress={press}
      testID="incident-on-it"
    >
      {may.isMine(incident) ? "I’m on it" : "They are on it"}
    </DayButton>
  );
}

/** Ring whoever has it, unless that is the reader. */
function CallButton({ incident: { holder }, isMine }: CallButtonProps) {
  const size = useThumbSize();
  if (holder === null || isMine) return null;
  const { name, phone } = holder;
  return <RingButton {...{ phone, size }} name={shortName(name)} isNamed testID="incident-call" />;
}

interface CallButtonProps {
  readonly incident: Pick<Incident, "holder">;
  readonly isMine: boolean;
}

/** For one that can't wait: the first Super Admin with a number who isn't on it already. */
function SeniorButton({ incident, seniors, may }: IncidentActionsProps) {
  const size = useThumbSize();
  const { holder, severity } = incident;
  const others = seniors.filter(
    ({ id, phone }) => phone !== null && id !== holder?.userId && !may.isMe(id),
  );
  const [senior] = others;
  if (!senior || !isIncidentSerious(severity)) return null;
  const look = { size, isNamed: true, testID: "incident-call-senior" } as const;
  return <RingButton name={shortName(senior.name)} phone={senior.phone} {...look} />;
}

/**
 * Who can be rung about an incident, whose it becomes, and that somebody is on it (AProblems). Only what is the reader's
 * to do is drawn.
 *
 *   <IncidentActions {...{ projectId, incident, seniors, may }} onAsk={open} />
 */
export function IncidentActions(props: IncidentActionsProps) {
  const { incident, may, onAsk } = props;
  return (
    <Row gap={2.5} wrap>
      <CallButton incident={incident} isMine={may.isMine(incident)} />
      <OnItButton {...props} />
      {may.canRun && incident.holder !== null ? (
        <DayButton variant="secondary" onPress={() => onAsk("give")} testID="incident-give">
          Give it to somebody else
        </DayButton>
      ) : null}
      <SeniorButton {...props} />
    </Row>
  );
}

interface Quiet {
  readonly ask: IncidentAsk;
  readonly label: string;
}

/** What is done now and then, in the order of how often. */
function quietOnes({ incident, may }: IncidentActionsProps): readonly Quiet[] {
  return [
    !may.canRun && may.isMine(incident) && { ask: "give", label: "When I look again" },
    incident.status !== "escalated" &&
      may.may(incident, "escalated") && { ask: "up", label: "Take it up" },
    may.canRun && { ask: "said", label: "Change what it says" },
  ].filter((each): each is Quiet => each !== false);
}

/** What is done now and then, as words. */
export function QuietActions(props: IncidentActionsProps) {
  const quiet = quietOnes(props);
  if (quiet.length === 0) return null;
  return (
    <Row gap={5} wrap>
      {quiet.map(({ ask, label }) => (
        <DayButton
          key={ask}
          variant="link"
          atDesk="sm"
          onPress={() => props.onAsk(ask)}
          testID={`incident-${ask}`}
        >
          {label}
        </DayButton>
      ))}
    </Row>
  );
}

/**
 * What an incident waits for: somebody to have it while nobody does, and then what fixed it. One gold button, the other of
 * the two beneath it.
 *
 *   <NextAction {...{ projectId, incident, seniors, may }} onAsk={open} />
 */
export function NextAction({ incident, may, onAsk }: IncidentActionsProps) {
  const isNobodys = incident.holder === null && may.canRun;
  const canFix = may.may(incident, "resolved");
  if (!isNobodys && !canFix) return null;
  return (
    <Stack gap={2.5}>
      {isNobodys ? (
        <DayButton fullWidth atDesk="lg" onPress={() => onAsk("give")} testID="incident-give-first">
          Give it to somebody
        </DayButton>
      ) : null}
      {canFix ? (
        <DayButton
          fullWidth
          atDesk="lg"
          variant={isNobodys ? "secondary" : "primary"}
          onPress={() => onAsk("fixed")}
          testID="incident-fixed"
        >
          Write what fixed it
        </DayButton>
      ) : null}
    </Stack>
  );
}
