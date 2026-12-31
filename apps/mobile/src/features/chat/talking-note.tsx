import { hasOwnWedding, useMe } from "@ampm/api-client";
import { Link, Stack, Text } from "@ampm/ui";

/**
 * A chat is not where anything is agreed to: said under it, with the way to what does wait for their yes.
 *
 *   <TalkingNote />
 */
export function TalkingNote() {
  const isFamily = hasOwnWedding(useMe().data);
  return (
    <Stack gap={0} testID="talking-note">
      <Text className="text-sm">
        Chat is for talking. A yes here doesn’t count as a decision: approve things on their own
        page.
      </Text>
      <Link
        href={isFamily ? "/portal/approvals" : "/portal/requests"}
        variant="standalone"
        testID="chat-to-enquiries"
      >
        See what needs your yes
      </Link>
    </Stack>
  );
}
