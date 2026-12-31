import { capitalised, type MeResponse } from "@ampm/core";
import { ListItem } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";

/** The weddings a team member works on, and as what. Nothing while there is none. */
export function WeddingsCard({ memberships }: { readonly memberships: MeResponse["memberships"] }) {
  if (memberships.length === 0) return null;
  return (
    <Panel title={memberships.length === 1 ? "Your wedding" : "Your weddings"} testID="weddings">
      <RowList>
        {memberships.map(({ projectId, projectRole, clientSide }) => (
          <ListItem
            key={projectId}
            tone="plain"
            title={capitalised(projectRole.replaceAll("_", " "))}
            subtitle={clientSide ? `${clientSide}’s side` : undefined}
          />
        ))}
      </RowList>
    </Panel>
  );
}
