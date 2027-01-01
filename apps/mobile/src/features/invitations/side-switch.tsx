import { View } from "react-native";

import { ChoiceChips } from "@/features/shown-versions/choice-chips";

import { sideName } from "./invitation-look";
import type { SideChoice } from "./use-side";

export interface SideSwitchProps {
  readonly words: SideChoice;
}

/**
 * The way between the bride's side's words and the groom's (AInvites): only where each has words of its own.
 *
 *   <SideSwitch words={useSide(version.words)} />
 */
export function SideSwitch({ words: { sides, side, choose } }: SideSwitchProps) {
  if (sides.length < 2) return null;
  return (
    // On a phone it stands under the words' heading, not beside it.
    <View className="pt-2 md:pt-0">
      <ChoiceChips
        label="Whose words"
        options={sides.map((each) => ({ value: each, label: sideName(each) }))}
        value={side}
        onChange={choose}
        testID="invitation-side"
      />
    </View>
  );
}
