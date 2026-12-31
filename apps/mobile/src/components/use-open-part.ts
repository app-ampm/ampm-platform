import { useRef, type ComponentRef, type RefObject } from "react";
import type { View } from "react-native";

import { useLayoutAt, useScrollToPart } from "@ampm/ui";

export interface OpenPart {
  /** On the view that holds what is open. */
  readonly part: RefObject<ComponentRef<typeof View> | null>;
  /** After a row was pressed: goes there where it stands under the list, and does nothing beside it. */
  readonly show: () => void;
}

/**
 * What a press on a row opens stands beside the list at a desk and under it on a narrow page, where nobody would see it
 * change: there the page goes to it.
 *
 *   const { part, show } = useOpenPart();
 *   <PageColumns main={<Rows onOpen={(id) => { setOpen(id); show(); }} />} side={<View ref={part}>…</View>} />
 */
export function useOpenPart(): OpenPart {
  const isStacked = !useLayoutAt("lg");
  const scrollTo = useScrollToPart();
  const part = useRef<ComponentRef<typeof View>>(null);
  return {
    part,
    show: () => {
      if (isStacked) scrollTo(part);
    },
  };
}
