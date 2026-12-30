import { View } from "react-native";

import type { MeResponse } from "@ampm/core";
import { Artwork, Avatar, Card, Row, Text } from "@ampm/ui";

import { personLine } from "./account.format";

/** App-More: the client on deep peacock, gold initials, with a feather at the corner. */
function ClientHeading({ me }: { readonly me: MeResponse }) {
  const { name, phone, email } = me.principal;
  const line = personLine(me);
  return (
    <Card tone="peacock" className="rounded-bar p-4.5" testID="person">
      <Row gap={3.5} align="center" className="min-h-18">
        <Avatar name={name} size="2xl" />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="heading" accessibilityRole="header" aria-level={1} className="text-xl">
            {name}
          </Text>
          {line ? (
            <Text weight="semibold" className="text-md">
              {line}
            </Text>
          ) : null}
          <Text variant="bodySmall" tone="muted">
            {phone ?? email ?? "No mobile or email yet"}
          </Text>
        </View>
        <Artwork name="feather" fit="contain" className="h-20 w-12" />
      </Row>
    </Card>
  );
}

/** Team-More: the team member on the night itself, with their roles under their name. */
function StaffHeading({ me }: { readonly me: MeResponse }) {
  return (
    <Row gap={3.5} align="center" testID="person">
      <Avatar name={me.principal.name} size="2xl" tone="highlight" />
      <View className="min-w-0 flex-1">
        <Text variant="heading" accessibilityRole="header" aria-level={1} className="text-3xl">
          {me.principal.name}
        </Text>
        <Text tone="muted" className="text-md">
          {personLine(me)}
        </Text>
        <Text variant="bodySmall" tone="muted">
          {me.principal.email ?? me.principal.phone ?? ""}
        </Text>
      </View>
    </Row>
  );
}

/**
 * Who is signed in, at the top of More on a phone.
 *
 *   <PersonHeading me={me} />
 */
export function PersonHeading({ me }: { readonly me: MeResponse }) {
  return me.principal.type === "staff" ? <StaffHeading me={me} /> : <ClientHeading me={me} />;
}
