import { Callout } from "@ampm/ui";

import type { WeddingStop } from "./wedding-stop";

/** Over a page that can be read but not changed: why, in AMPM's words where it left some (D-307). */
export function WeddingStopNote({ stop }: { readonly stop: WeddingStop | null }) {
  if (!stop) return null;
  return (
    <Callout kind="awaiting-confirmation" title={stop.title} testID="wedding-stop">
      {stop.message}
    </Callout>
  );
}
