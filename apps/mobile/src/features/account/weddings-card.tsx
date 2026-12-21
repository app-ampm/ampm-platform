import { capitalised, type MeResponse } from "@ampm/core";
import { Card, FactList, Text } from "@ampm/ui";

/** The weddings a team member works on, and as what. Nothing while there is none. */
export function WeddingsCard({ memberships }: { readonly memberships: MeResponse["memberships"] }) {
  if (memberships.length === 0) return null;
  return (
    <Card tone="paper" className="gap-3 md:rounded-3xl md:px-7 md:pb-5 md:pt-5.5" testID="weddings">
      <Text variant="heading" accessibilityRole="header" className="text-xl md:text-2xl">
        {memberships.length === 1 ? "Your wedding" : "Your weddings"}
      </Text>
      <FactList
        items={memberships.map(({ projectId, projectRole, clientSide }) => ({
          key: projectId,
          label: "Role",
          title: capitalised(projectRole.replaceAll("_", " ")),
          detail: clientSide ? `${clientSide}’s side` : undefined,
        }))}
      />
    </Card>
  );
}
