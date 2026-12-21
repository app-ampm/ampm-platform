import type { ReactNode } from "react";

import type { ArchBehind, ArchEdge } from "./arch-image.styles";

export interface ArchFrameProps {
  readonly width: number;
  readonly height: number;
  readonly edge: ArchEdge | "none";
  readonly behind: ArchBehind;
  /** The picture; it fills its parent. */
  readonly children: ReactNode;
}
