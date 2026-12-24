import { hasSampleWedding, useMe } from "@ampm/api-client";
import { Callout } from "@ampm/ui";

/**
 * Over the sample wedding a demo prospect looks around (D-316): whose it is, and that its people and its
 * places are made up. Nothing for a family on their own. The strip over every page of a demo has the way to
 * talk to AMPM.
 *
 *   <SampleNote name={wedding.name} />
 */
export function SampleNote({ name }: { readonly name: string }) {
  const me = useMe();
  if (!hasSampleWedding(me.data)) return null;
  return (
    <Callout kind="info" title={`${name}, a sample wedding`} testID="sample-wedding-note">
      The couple, the places and AMPM’s people here are made up. Yours would have the same pages.
    </Callout>
  );
}
