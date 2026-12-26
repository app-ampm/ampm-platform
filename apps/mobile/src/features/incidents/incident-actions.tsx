import { useMoveIncident } from "@ampm/api-client";
import { isIncidentSerious, type DayContact, type Incident } from "@ampm/core";
import { Button, Row, Stack } from "@ampm/ui";

import { RingButton } from "@/components/ring-button";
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
  const isMine = may.isMine(incident);
  const press = (): void => {
    if (move.isPending) return;
    const given = { status: "in_progress", text: null, version } as const;
    change(move, { incidentId, move: given }, () => null);
  };
  return (
    <Button
      variant={isMine ? "ink" : "secondary"}
      icon="check"
      loading={move.isPending}
      onPress={press}
      testID="incident-on-it"
    >
      {isMine ? "I’m on it" : "They are on it"}
    </Button>
  );
}

/** Ring whoever has it, or give it to somebody while nobody does. */
function FirstButton({ incident, may, onAsk }: IncidentActionsProps) {
  const { holder } = incident;
  if (holder === null) {
    if (!may.canRun) return null;
    return (
      <Button
        variant="ink"
        icon="user-plus"
        onPress={() => onAsk("give")}
        testID="incident-give-first"
      >
        Give it to somebody
      </Button>
    );
  }
  if (may.isMine(incident)) return null;
  const { name, phone } = holder;
  const look = { variant: "ink", size: "md", isNamed: true, testID: "incident-call" } as const;
  return <RingButton name={shortName(name)} phone={phone} {...look} />;
}

/** For one that can't wait: the first Super Admin with a number who isn't on it already. */
function SeniorButton({ incident, seniors, may }: IncidentActionsProps) {
  const { holder, severity } = incident;
  const others = seniors.filter(
    ({ id, phone }) => phone !== null && id !== holder?.userId && !may.isMe(id),
  );
  const [senior] = others;
  if (!senior || !isIncidentSerious(severity)) return null;
  const look = { size: "md", isNamed: true, testID: "incident-call-senior" } as const;
  return <RingButton name={shortName(senior.name)} phone={senior.phone} {...look} />;
}

interface Quiet {
  readonly ask: IncidentAsk;
  readonly label: string;
}

/** What is done now and then, smaller, in the order of how often. */
function quietOnes({ incident, may }: IncidentActionsProps): readonly Quiet[] {
  const { holder, status } = incident;
  const isRunner = may.canRun;
  return [
    may.canReport && { ask: "note", label: "Write about it" },
    isRunner && holder !== null && { ask: "give", label: "Give it to somebody else" },
    !isRunner && may.isMine(incident) && { ask: "give", label: "When I look again" },
    status !== "escalated" && may.may(incident, "escalated") && { ask: "up", label: "Take it up" },
    isRunner && { ask: "said", label: "Change what it says" },
  ].filter((each): each is Quiet => each !== false);
}

/**
 * What can be done about an incident, for whoever reads it: ring who has it, say that it is fixed, give it to somebody
 * (Admin-Incidents). Only what is theirs to do is drawn.
 *
 *   <IncidentActions {...{ projectId, incident, seniors, may }} onAsk={open} />
 */
export function IncidentActions(props: IncidentActionsProps) {
  const { incident, may, onAsk } = props;
  return (
    <Stack gap={3}>
      <Row gap={2.5} wrap>
        <FirstButton {...props} />
        <OnItButton {...props} />
        {may.may(incident, "resolved") ? (
          <Button variant="secondary" onPress={() => onAsk("fixed")} testID="incident-fixed">
            Write what fixed it
          </Button>
        ) : null}
        <SeniorButton {...props} />
      </Row>
      <Row gap={4} wrap>
        {quietOnes(props).map(({ ask, label }) => (
          <Button
            key={ask}
            variant="link"
            size="sm"
            onPress={() => onAsk(ask)}
            testID={`incident-${ask}`}
          >
            {label}
          </Button>
        ))}
      </Row>
    </Stack>
  );
}
