import { useBudgetStatementLink } from "@ampm/api-client";
import { Button } from "@ampm/ui";

import { useOpenLink } from "@/features/hotels-admin/use-open-link";

/**
 * A PDF of the budget and the payments as they stand now, to keep or to print (CP-24, D-326).
 *
 *   <GetStatement projectId={wedding.id} />
 */
export function GetStatement({ projectId }: { readonly projectId: string }) {
  const link = useBudgetStatementLink(projectId);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(undefined, callbacks));
  return (
    <Button
      variant="link"
      loading={link.isPending}
      onPress={open}
      accessibilityLabel="Download the statement, as a PDF"
      testID="budget-statement"
    >
      Download the statement
    </Button>
  );
}
