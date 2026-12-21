import { StateView, type StateViewProps } from "../state-view";

export interface EmptyStateProps extends Omit<StateViewProps, "iconTone"> {
  /**
   * `nothing` (default): there is nothing here yet. `noMatch`: a filter or a search left nothing, so
   * offer the nearest answer and "Clear filters". Each has its own picture.
   */
  readonly reason?: "nothing" | "noMatch" | undefined;
}

const PICTURE = { nothing: "invite", noMatch: "dunes" } as const;

/**
 * Nothing to show: say what creates the first row and offer that action if the person may take it. A
 * state that isn't an empty list (a lock, a lost page) passes an `icon` instead of the picture.
 *
 *   <EmptyState title="No requests yet" description="When Ananya asks for something, it lands here."
 *     action={{ label: "Write one down for them", onPress }} />
 *   <EmptyState reason="noMatch" title="No hotels like that" description="…"
 *     action={{ label: "Show those two", onPress }} secondaryAction={{ label: "Clear filters", onPress: clear }} />
 *   <EmptyState icon="lock" title="Finance isn't part of your role" />
 */
export function EmptyState({ reason = "nothing", icon, scene, ...rest }: EmptyStateProps) {
  return <StateView icon={icon} scene={scene ?? (icon ? undefined : PICTURE[reason])} {...rest} />;
}
