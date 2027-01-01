import { View } from "react-native";

import { useMoveDesign } from "@ampm/api-client";
import type { DesignDetail } from "@ampm/core";
import { Button, Callout, Row, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { categoryName } from "@/features/designs/design-look";
import { InternalHint } from "@/features/hotels-admin/internal-hint";
import { wasShown } from "@/features/shown-versions/version.format";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { DesignAsking } from "./next-step";
import type { DesignRights } from "./use-design-permissions";

export interface DesignFactsProps {
  readonly design: DesignDetail;
  readonly rights: DesignRights;
  readonly onAsk: (asking: DesignAsking) => void;
}

/** Put it away, or delete one the family never saw. */
function PlaceButtons({ design, rights, onAsk }: DesignFactsProps) {
  const canDelete = rights.canDelete && !wasShown(design);
  if (!rights.canPutAway && !canDelete) return null;
  return (
    <Row gap={5} wrap>
      {rights.canPutAway ? (
        <Button variant="link" onPress={() => onAsk("put-away")} testID="design-put-away">
          Put it away
        </Button>
      ) : null}
      {canDelete ? (
        <Button variant="link" onPress={() => onAsk("delete")} testID="design-delete">
          Delete it
        </Button>
      ) : null}
    </Row>
  );
}

/** What AMPM wants of it, which no family reads. */
const Brief = ({ design: { brief } }: Pick<DesignFactsProps, "design">) => (
  <View className="gap-2 pb-2" testID="design-brief-shown">
    <Text tone={brief ? undefined : "muted"} className="text-md">
      {brief ?? "Nothing written yet."}
    </Text>
    <InternalHint text="Only the team sees this" />
  </View>
);

/**
 * What AMPM wants of a design, what it is of and for and who works on it (ADesignTeam's "The brief"), with the way to
 * change that.
 *
 *   <DesignFacts {...{ design, rights }} onAsk={setAsking} />
 */
export function DesignFacts(props: DesignFactsProps) {
  const { design, rights, onAsk } = props;
  return (
    <Panel
      title="The brief"
      trailing={
        rights.canEdit ? (
          <Button variant="link" onPress={() => onAsk("edit")} testID="design-edit">
            Edit
          </Button>
        ) : undefined
      }
      testID="design-facts"
    >
      <Brief design={design} />
      <FactRows
        items={[
          { key: "kind", label: "What it is", value: categoryName(design.category) },
          { key: "for", label: "What for", value: design.function?.name ?? "The whole wedding" },
          { key: "owner", label: "Works on it", value: design.owner.name },
        ]}
        isNarrow
      />
      <PlaceButtons {...props} />
    </Panel>
  );
}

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
