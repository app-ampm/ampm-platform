import { Icon } from "@ampm/ui";

/**
 * At the start of a list's row while some are being picked to change at once: a check when picked, a plus to pick.
 * Decoration: the row's spoken name says which.
 *
 *   <ListItem leading={<PickMark isPicked={ids.includes(lead.id)} />} accessibilityLabel="Picked. Meera Sharma" />
 */
export function PickMark({ isPicked }: { readonly isPicked: boolean }) {
  return (
    <Icon
      name={isPicked ? "check-circle" : "plus"}
      size="lg"
      tone={isPicked ? "primary" : "muted"}
    />
  );
}
