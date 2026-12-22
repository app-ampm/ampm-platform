import { useClientWeddings } from "@ampm/api-client";
import { Callout } from "@ampm/ui";

import { weddingStop, type WeddingStop } from "./wedding-stop";

/** Over a page that can be read but not changed: why, in AMPM's words where it left some (D-307). */
export function WeddingStopNote({ stop }: { readonly stop: WeddingStop | null }) {
  if (!stop) return null;
  return (
    <Callout kind="awaiting-confirmation" title={stop.title} testID="wedding-stop">
      {stop.message}
    </Callout>
  );
}

/**
 * The client's home says it first when a wedding of theirs is on hold (D-307), with the message AMPM left
 * them: the notice they were sent opens this page. Nothing otherwise.
 */
export function WeddingsOnHold() {
  const weddings = useClientWeddings().data?.items ?? [];
  return weddings
    .filter(({ status }) => status === "on_hold")
    .map((wedding) => (
      <WeddingStopNote key={wedding.id} stop={weddingStop(wedding, weddings.length === 1)} />
    ));
}
