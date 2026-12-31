import { View } from "react-native";

import type { MeResponse } from "@ampm/core";
import { Avatar, Row, Text } from "@ampm/ui";

import { personLine } from "./account.format";

/** How AMPM reaches the person: a client by phone first, a colleague by email. */
function reachedBy({ type, phone, email }: MeResponse["principal"]): string | null {
  return type === "staff" ? (email ?? phone ?? null) : (phone ?? email ?? "No mobile or email yet");
}

/**
 * Who is signed in, at the top of More on a phone (AmMore): their initials in gold, their name, and what they are here.
 *
 *   <PersonHeading me={me} />
 */
export function PersonHeading({ me }: { readonly me: MeResponse }) {
  const { principal } = me;
  const line = personLine(me);
  const reach = reachedBy(principal);
  return (
    <Row gap={4} align="center" testID="person">
      <Avatar name={principal.name} size="2xl" />
      <View className="min-w-0 flex-1">
        <Text variant="heading" accessibilityRole="header" aria-level={1} className="text-4xl">
          {principal.name}
        </Text>
        {line ? <Text className="text-md">{line}</Text> : null}
        {reach ? (
          <Text variant="bodySmall" tone="muted">
            {reach}
          </Text>
        ) : null}
      </View>
    </Row>
  );
}
