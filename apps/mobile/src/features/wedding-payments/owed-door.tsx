import { Icon, ListItem } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { useOwedPermissions } from "./use-owed-permissions";

/**
 * The way from Finance to the weddings' payments on a phone, which has no menu of an area's pages. Nothing while
 * weddings are switched off.
 *
 *   {isPhone ? <OwedDoor /> : null}
 */
export function OwedDoor() {
  const link = usePageLink();
  const { readsClients } = useOwedPermissions();
  if (!readsClients) return null;
  return (
    <ListItem
      tone="night"
      title="Wedding payments"
      subtitle="What families pay, and what we owe"
      leading={<Icon name="heart" />}
      showChevron
      {...link("/finance/weddings")}
      testID="finance-weddings"
    />
  );
}
