import { useState } from "react";

import type { InvitationSide, InvitationWords } from "@ampm/core";

import { wordsFor } from "./invitation-look";

export interface SideChoice {
  /** The sides that have words of their own, to go between; empty while one text is for everyone. */
  readonly sides: readonly InvitationSide[];
  readonly side: InvitationSide;
  readonly choose: (side: InvitationSide) => void;
  /** The words of the side that is on; null while there are none. */
  readonly text: string | null;
}

/**
 * Whose words are on the page: the bride's side until the groom's is pressed, or everyone's.
 *
 *   const words = useSide(version.words);
 *   <SideSwitch words={words} />
 *   <WordsCard text={words.text} />
 */
export function useSide(words: InvitationWords): SideChoice {
  const [chosen, choose] = useState<InvitationSide | null>(null);
  const sides = words.map(({ side }) => side).filter((side) => side !== "both");
  const side = sides.find((each) => each === chosen) ?? sides[0] ?? "both";
  return { sides, side, choose, text: wordsFor(words, side) };
}
