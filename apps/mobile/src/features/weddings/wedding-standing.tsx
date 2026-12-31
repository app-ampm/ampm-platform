import type { WeddingProjectStaffView } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { usePageLink } from "@/navigation/use-page-link";

import { useWeddingPermissions } from "./use-wedding-permissions";
import { WeddingMoveButtons, type WeddingMoveButtonsProps } from "./wedding-move-buttons";
import { weddingEditHref, weddingStatus } from "./weddings.format";

/** The way to change what a wedding is; nothing for whoever may not, or once it is finished. */
export function EditWedding({ wedding }: { readonly wedding: WeddingProjectStaffView }) {
  const link = usePageLink();
  const { canEdit } = useWeddingPermissions();
  if (wedding.status === "closed" || !canEdit(wedding)) return null;
  return (
    <Button
      variant="link"
      {...link(weddingEditHref(wedding.id))}
      accessibilityLabel="Edit the wedding"
      testID="wedding-edit"
    >
      Edit
    </Button>
  );
}

/**
 * Where the wedding stands, with what can be done about that and the way to change its facts, in a line under its
 * photograph.
 *
 *   <WeddingStanding wedding={wedding} onMove={setVerb} />
 */
export function WeddingStanding({ wedding, onMove }: WeddingMoveButtonsProps) {
  const { label, tone } = weddingStatus(wedding.status);
  return (
    <Row
      gap={4}
      justify="between"
      align="center"
      wrap
      className="min-h-17 border-b border-subtle py-3"
    >
      <StatusMark label={label} tone={tone} testID="wedding-status" />
      <Row gap={4} align="center" wrap>
        <WeddingMoveButtons wedding={wedding} onMove={onMove} />
        <EditWedding wedding={wedding} />
      </Row>
    </Row>
  );
}
