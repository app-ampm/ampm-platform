import type { InvitationSide } from "@ampm/core";
import { SegmentedControl } from "@ampm/ui";

import { sideName } from "./invitation-look";
import type { SideChoice } from "./use-side";

const isSide = (value: string): value is InvitationSide =>
  value === "both" || value === "bride" || value === "groom";

export interface SideSwitchProps {
  readonly words: SideChoice;
  /** Shares the width between them, as on a phone (App-Invite). */
  readonly fullWidth?: boolean | undefined;
}

/**
 * The switch between the bride's side and the groom's (App-Invite, Portal-Invites, Admin-Invitations): only where each
 * has words of its own.
 *
 *   <SideSwitch words={useSide(version.words)} />
 */
export function SideSwitch({ words, fullWidth = false }: SideSwitchProps) {
  const { sides, side, choose } = words;
  if (sides.length < 2) return null;
  return (
    <SegmentedControl
      accessibilityLabel="Whose words"
      fullWidth={fullWidth}
      options={sides.map((each) => ({ value: each, label: sideName(each) }))}
      value={side}
      onChange={(value) => {
        if (isSide(value)) choose(value);
      }}
      testID="invitation-side"
    />
  );
}
