import type { ClientRequest } from "@ampm/core";
import { Artwork } from "@ampm/ui";

import { requestLook } from "./requests.format";

export interface RequestPictureProps {
  readonly request: Pick<ClientRequest, "topic" | "function">;
  /** Size and corners: `h-14 w-16 rounded`. */
  readonly className: string;
}

/** What a request is about, seen: its function's drawing, or the papers of anything else. */
export function RequestPicture({ request, className }: RequestPictureProps) {
  return <Artwork name={requestLook(request).scene} className={className} />;
}
