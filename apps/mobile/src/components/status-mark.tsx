import { Icon, Row, Text, type StatusTone } from "@ampm/ui";

export interface StatusMarkProps {
  readonly label: string;
  /** `danger`: somebody here has something to do. `success`: done. The rest is plain, and `neutral` quieter still. */
  readonly tone?: StatusTone | undefined;
  readonly testID?: string | undefined;
}

/** What waits for somebody is gold behind the waiting mark, what is done ivory with a gold tick, the rest quiet. */
const LOOK = {
  danger: { icon: "alert-circle", tone: "accent", weight: "semibold" },
  warning: { icon: null, tone: "body", weight: "medium" },
  success: { icon: "check", tone: "primary", weight: "semibold" },
  info: { icon: null, tone: "body", weight: "medium" },
  brand: { icon: null, tone: "body", weight: "medium" },
  neutral: { icon: null, tone: "muted", weight: "medium" },
} as const satisfies Record<StatusTone, object>;

/**
 * Where something stands, in words at the end of its row or in a table (AHotelsTeam, AWedList, ADesigns): "Old, 14 June"
 * in gold for what somebody has to see to, "Active" behind a tick for what is settled, plain words for everything else.
 *
 *   <StatusMark label="Not signed" tone="danger" />
 */
export function StatusMark({ label, tone = "info", testID }: StatusMarkProps) {
  const { icon, tone: ink, weight } = LOOK[tone];
  return (
    <Row gap={1.5} align="center" className="shrink" testID={testID}>
      {icon ? <Icon name={icon} size="xs" tone="accent" /> : null}
      <Text weight={weight} tone={ink} className="min-w-0 shrink text-sm">
        {label}
      </Text>
    </Row>
  );
}
