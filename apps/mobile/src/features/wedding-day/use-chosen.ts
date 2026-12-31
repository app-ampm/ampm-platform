import { useEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import type { View } from "react-native";

import { useLayoutAt, useScrollToPart } from "@ampm/ui";

export interface Chosen {
  /** The one that was pressed last; null until one is. */
  readonly chosenId: string | null;
  readonly choose: (id: string) => void;
  /** Goes round its panel. */
  readonly panel: RefObject<ComponentRef<typeof View> | null>;
  /** The panel stands beside the list and not under it. */
  readonly isBeside: boolean;
}

/**
 * Which of a list stands in the panel beside it (AProblems, ALostFound). On a phone the panel is under the list, which may
 * be longer than the screen, so a press goes there.
 *
 *   const { chosenId, choose, panel, isBeside } = useChosen();
 *   <Rows onOpen={choose} /> … <View ref={panel}><OneOfThem /></View>
 */
export function useChosen(): Chosen {
  const isBeside = useLayoutAt("lg");
  const scrollTo = useScrollToPart();
  const panel = useRef<ComponentRef<typeof View>>(null);
  const [pressed, setPressed] = useState({ id: null as string | null, times: 0 });
  const gone = useRef(0);
  useEffect(() => {
    if (gone.current === pressed.times) return;
    gone.current = pressed.times;
    if (!isBeside) scrollTo(panel);
  }, [pressed, isBeside, scrollTo]);
  const choose = (id: string): void => setPressed(({ times }) => ({ id, times: times + 1 }));
  return { chosenId: pressed.id, choose, panel, isBeside };
}
