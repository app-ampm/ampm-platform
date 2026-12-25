import { use } from "react";
import { View } from "react-native";

import type { RoleView } from "@ampm/core";
import {
  DataTable,
  Icon,
  ListItem,
  Row,
  Stack,
  Text,
  useBreakpoint,
  useIsClient,
  type DataTableColumn,
} from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";
import { TeamLookContext } from "@/navigation/team-look";

import { RoleReachChip } from "./role-reach-chip";
import { roleSummary, roleTypeLabel } from "./roles.format";
import { REACH_LEGEND, ROLE_AREAS, reachInto, reachInWords } from "./roles.matrix";
import { TableCard } from "./table-card";

function RoleCell({ role }: { readonly role: RoleView }) {
  return (
    <View>
      <Text weight="bold" numberOfLines={2}>
        {role.name}
      </Text>
      {role.isSystem ? null : (
        <Text tone="muted" className="text-md">
          {roleTypeLabel(role.isSystem)}
        </Text>
      )}
    </View>
  );
}

// One column for the role and eight for what people ask about: they need the width the open menu leaves
// from 1280, so a narrower window reads each role in words instead.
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
    width: area.isCost ? 116 : 100,
    render: (role: RoleView) => (
      <RoleReachChip reach={reachInto(role.capabilities, area)} isCost={area.isCost} />
    ),
  })),
];

/** What the chips mean, under the table. */
function Legend() {
  return (
    <Row gap={5} wrap testID="roles-legend">
      {REACH_LEGEND.map(({ reach, isCost, meaning }) => (
        <Row key={meaning} gap={2}>
          {/* The chip is the table's own, so it keeps the paper card's colours on the night page. */}
          <View className="on-paper">
            <RoleReachChip reach={reach} isCost={isCost} />
          </View>
          <Text tone="muted" weight="semibold" className="text-md">
            {meaning}
          </Text>
        </Row>
      ))}
    </Row>
  );
}

export interface RolesTableProps {
  readonly roles: readonly RoleView[];
  readonly onOpen: (role: RoleView) => void;
}

/** The roles in words on the page, in the team's new look. */
function RoleRows({ roles, onOpen }: RolesTableProps) {
  return (
    <View testID="roles-table">
      <RowList>
        {roles.map((role, index) => (
          <PhoneRow
            key={role.id}
            title={role.name}
            detail={reachInWords(role)}
            trailing={<Icon name="chevron-right" size="sm" tone="muted" />}
            press={{ onPress: () => onOpen(role) }}
            label={roleSummary(role)}
            isFirst={index === 0}
            testID={`role-row-${role.roleKey}`}
          />
        ))}
      </RowList>
    </View>
  );
}

/**
 * Every role against the eight things people ask about, from 1280 (Admin-Roles); below it a row for each
 * role with the same answer in words. A row opens everything the role can do.
 *
 *   <RolesTable roles={roles} onOpen={openRole} />
 */
export function RolesTable({ roles, onOpen }: RolesTableProps) {
  const { atLeast } = useBreakpoint();
  const isClient = useIsClient();
  const isTable = isClient && atLeast("xl");
  const isNewLook = use(TeamLookContext) !== null;
  if (!isTable && isNewLook) return <RoleRows roles={roles} onOpen={onOpen} />;
  if (!isTable) {
    return (
      <TableCard testID="roles-table">
        {roles.map((role, index) => (
          <ListItem
            key={role.id}
            tone="plain"
            title={role.name}
            subtitle={reachInWords(role)}
            showChevron
            onPress={() => onOpen(role)}
            accessibilityLabel={roleSummary(role)}
            className={index === 0 ? "border-t-0 px-2" : "px-2"}
          />
        ))}
      </TableCard>
    );
  }
  return (
    <Stack gap={4.5}>
      <TableCard testID="roles-table">
        <DataTable
          columns={COLUMNS}
          rows={roles}
          keyExtractor={(role) => role.id}
          onRowPress={onOpen}
          rowAccessibilityLabel={roleSummary}
        />
      </TableCard>
      <Legend />
    </Stack>
  );
}
