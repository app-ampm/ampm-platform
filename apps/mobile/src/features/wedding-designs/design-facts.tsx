import { useMoveDesign } from "@ampm/api-client";
import type { DesignDetail } from "@ampm/core";
import { Button, Callout, InternalPanel, Row, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { categoryName } from "@/features/designs/design-look";
import { wasShown } from "@/features/shown-versions/version.format";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { DesignButtonsProps } from "./design-buttons";

type FactsProps = Pick<DesignButtonsProps, "design" | "rights" | "onAsk">;

/** Put it away, or delete one the family never saw. */
function PlaceButtons({ design, rights, onAsk }: FactsProps) {
  const canDelete = rights.canDelete && !wasShown(design);
  if (!rights.canPutAway && !canDelete) return null;
  return (
    <Row gap={2} wrap>
      {rights.canPutAway ? (
        <Button
          variant="secondary"
          size="sm"
          onPress={() => onAsk("put-away")}
          testID="design-put-away"
        >
          Put it away
        </Button>
      ) : null}
      {canDelete ? (
        <Button variant="ghost" size="sm" onPress={() => onAsk("delete")} testID="design-delete">
          Delete it
        </Button>
      ) : null}
    </Row>
  );
}

/** What a design is of and for, and who works on it, with the way to change that. */
export function DesignFacts({ design, rights, onAsk }: FactsProps) {
  return (
    <Panel
      title="The details"
      trailing={
        rights.canEdit ? (
          <Button
            variant="secondary"
            size="sm"
            icon="edit"
            onPress={() => onAsk("edit")}
            testID="design-edit"
          >
            Edit
          </Button>
        ) : undefined
      }
      testID="design-facts"
    >
      <FactRows
        items={[
          { key: "kind", label: "What it is", value: categoryName(design.category) },
          { key: "for", label: "What for", value: design.function?.name ?? "The whole wedding" },
          { key: "owner", label: "Works on it", value: design.owner.name },
        ]}
      />
      <PlaceButtons {...{ design, rights, onAsk }} />
    </Panel>
  );
}

/** What AMPM wants of it, which no family reads. */
export const DesignBrief = ({ design: { brief } }: Pick<FactsProps, "design">) => (
  <InternalPanel testID="design-brief-shown">
    <Text variant="label">The brief</Text>
    <Text tone={brief ? undefined : "muted"}>{brief ?? "Nothing written yet."}</Text>
  </InternalPanel>
);

export interface PutAwayNoteProps {
  readonly projectId: string;
  readonly design: DesignDetail;
  readonly canBringBack: boolean;
}

/** Over a design that was put away: what that means, and the way back. */
export function PutAwayNote({ projectId, design, canBringBack }: PutAwayNoteProps) {
  const move = useMoveDesign({ projectId, designId: design.id });
  const change = useSheetChange(() => undefined);
  const bringBack = (): void => {
    if (move.isPending) return;
    change(move, "restore", () => ({ title: `${design.title} is back`, tone: "success" }));
  };
  return (
    <Callout
      kind="info"
      title="This design is put away"
      action={canBringBack ? { label: "Bring it back", onPress: bringBack } : undefined}
      testID="design-put-away-note"
    >
      The family sees nothing of it, and nothing in it changes.
    </Callout>
  );
}
