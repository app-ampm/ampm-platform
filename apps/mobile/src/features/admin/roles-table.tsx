import { View } from "react-native";

import type { RoleView } from "@ampm/core";
import {
  DataTable,
  ListItem,
  Stack,
  Text,
  useLayoutAt,
  type DataTableColumn,
  type PageLink,
} from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { TablePanel } from "@/components/table-panel";

import { roleSummary, roleTypeLabel } from "./roles.format";
import { ROLE_AREAS, reachInto, reachInWords, reachWord, type RoleArea } from "./roles.matrix";

function RoleCell({ role }: { readonly role: RoleView }) {
  return (
    <View>
      <Text weight="semibold" tone="primary" className="text-md" numberOfLines={2}>
        {role.name}
      </Text>
      {role.isSystem ? null : (
        <Text variant="bodySmall" tone="muted">
          {roleTypeLabel(role.isSystem)}
        </Text>
      )}
    </View>
  );
}

/** How far the role reaches, in a word: all of it stands out, and a dash is nothing at all. */
function ReachCell({ role, area }: { readonly role: RoleView; readonly area: RoleArea }) {
  const reach = reachInto(role.capabilities, area);
  const word = reachWord(reach, area.isCost);
  if (reach === "none") {
    return (
      <Text tone="muted" accessibilityLabel={word} className="text-md">
        –
      </Text>
    );
  }
  const isWhole = reach === "all" || (area.isCost && reach === "read");
  return (
    <Text
      weight={isWhole ? "semibold" : "medium"}
      tone={isWhole ? "primary" : "body"}
      className="text-md"
    >
      {word}
    </Text>
  );
}

// One column for the role and eight for what people ask about: they fit beside the open menu from 1280, so a narrower
// window reads each role in words instead.
const COLUMNS: DataTableColumn<RoleView>[] = [
  {
    key: "role",
    header: "Role",
    width: 180,
    grow: true,
    render: (role) => <RoleCell role={role} />,
  },
  ...ROLE_AREAS.map((area) => ({
    key: area.key,
    header: area.label,
    width: area.isCost ? 104 : 96,
    // "Weddings" needs all of its own.
    minWidth: area.key === "weddings" ? undefined : 84,
    render: (role: RoleView) => <ReachCell role={role} area={area} />,
  })),
];

export interface RolesTableProps {
  readonly roles: readonly RoleView[];
  /** The page of one role. */
  readonly linkTo: (role: RoleView) => PageLink;
}

function RoleRows({ roles, linkTo }: RolesTableProps) {
  return (
    <View testID="roles-table">
      <RowList>
        {roles.map((role) => (
          <ListItem
            key={role.id}
            tone="plain"
            title={role.name}
            titleLines={2}
            subtitle={reachInWords(role)}
            subtitleLines={4}
            showChevron
            {...linkTo(role)}
            accessibilityLabel={roleSummary(role)}
            testID={`role-row-${role.roleKey}`}
          />
        ))}
      </RowList>
    </View>
  );
}

/**
 * Every role against the eight things people ask about, from 1280 (ASettings), read from the rights each role holds;
 * below it a row for each role with the same answer in words. A row opens the role's page.
 *
 *   <RolesTable roles={roles} linkTo={linkTo} />
 */
export function RolesTable({ roles, linkTo }: RolesTableProps) {
  const isTable = useLayoutAt("xl");
  if (!isTable) return <RoleRows roles={roles} linkTo={linkTo} />;
  return (
    <Stack gap={4.5}>
      <TablePanel testID="roles-table">
        <DataTable
          columns={COLUMNS}
          rows={roles}
          keyExtractor={(role) => role.id}
          rowLink={linkTo}
          rowAccessibilityLabel={roleSummary}
        />
      </TablePanel>
      <Text tone="muted" className="text-md" testID="roles-legend">
        “Theirs” means only the weddings a person is on. “Read” means they see it and can’t change
        it.
      </Text>
    </Stack>
  );
}
