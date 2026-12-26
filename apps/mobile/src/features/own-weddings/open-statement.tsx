import { useClosingStatementLink } from "@ampm/api-client";
import { Button } from "@ampm/ui";

import { useOpenLink } from "@/features/hotels-admin/use-open-link";

export interface OpenStatementProps {
  readonly projectId: string;
  /** "Open the statement" where it stands alone, "Download" beside the account it is of. */
  readonly label: string;
}

/**
 * The family's closing statement, as a PDF made as things stand (D-426).
 *
 *   <OpenStatement projectId={wedding.id} label="Open the statement" />
 */
export function OpenStatement({ projectId, label }: OpenStatementProps) {
  const link = useClosingStatementLink(projectId);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(undefined, callbacks));
  return (
    <Button
      variant="secondary"
      icon="download"
      loading={link.isPending}
      onPress={open}
      accessibilityLabel={`${label}: your closing statement, as a PDF`}
      testID="closing-statement-open"
    >
      {label}
    </Button>
  );
}
