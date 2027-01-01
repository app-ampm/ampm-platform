import type { WeddingProjectStaffView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";
import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { useWeddingPermissions } from "./use-wedding-permissions";
import type { WeddingVerb } from "./wedding-moves";
import { weddingStatus } from "./weddings.format";

interface WeddingHoldProps {
  readonly wedding: WeddingProjectStaffView;
}

/** The gold band while a wedding is on hold (D-307): what that means for the family, and the way out. */
export function OnHoldBanner({
  wedding,
  onMove,
}: WeddingHoldProps & { readonly onMove: (verb: WeddingVerb) => void }) {
  const canResume = useWeddingPermissions().movesOf(wedding).includes("resume");
  if (!wedding.hold) return null;
  return (
    <ActionBanner
      icon="lock"
      title="This wedding is on hold"
      action={
        canResume ? (
          <Button variant="ink" onPress={() => onMove("resume")} testID="wedding-resume">
            Resume
          </Button>
        ) : undefined
      }
      testID="wedding-on-hold"
    >
      The family can read everything, but can’t change anything until it’s resumed.
    </ActionBanner>
  );
}

/** Why it is on hold, what the family was told, and where it goes back to. For the team only. */
export function HoldPanel({ wedding: { hold } }: WeddingHoldProps) {
  if (!hold) return null;
  return (
    <Panel title="Why it’s on hold" testID="wedding-hold-panel">
      <FactRows
        isNarrow
        items={[
          {
            key: "hold-reason",
            label: "Reason",
            value: hold.reason,
            detail: "Only the team sees it",
          },
          {
            key: "hold-message",
            label: "Family told",
            value: hold.clientMessage ?? "Only that it’s on hold",
          },
          {
            key: "hold-before",
            label: "Goes back to",
            value: weddingStatus(hold.statusBefore).label,
          },
        ]}
      />
    </Panel>
  );
}
