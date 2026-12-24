import { listInWords } from "@ampm/core";
import { Card, Text } from "@ampm/ui";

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
    <Card className="gap-2 rounded-xl p-5 md:rounded-3xl md:p-7" testID="vendors-looking">
      <Text variant="heading" accessibilityRole="header">
        We’re looking again
      </Text>
      <Text>{`You said no to ${names}. You’ll hear from us once we have somebody else.`}</Text>
      {missing ? <Text tone="muted">{`What you told us: “${missing}”`}</Text> : null}
    </Card>
  );
}
