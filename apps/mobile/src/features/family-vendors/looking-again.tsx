import { listInWords } from "@ampm/core";
import { Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import type { FamilyWork } from "./family-works";

/**
 * They said no to everybody sent for a work: that AMPM is looking again, and whom they turned down (CP-26).
 *
 *   <LookingAgain work={work} />
 */
export function LookingAgain({ work: { declined } }: { readonly work: FamilyWork }) {
  const names = listInWords(declined.map(({ option }) => option.vendor.name));
  const missing = declined.map(({ option }) => option.answer?.comment).find(Boolean);
  return (
    <Panel title="We’re looking again" testID="vendors-looking">
      <Text>{`You said no to ${names}. You’ll hear from us once we have somebody else.`}</Text>
      {missing ? <Text className="text-md">{`What you told us: “${missing}”`}</Text> : null}
    </Panel>
  );
}
