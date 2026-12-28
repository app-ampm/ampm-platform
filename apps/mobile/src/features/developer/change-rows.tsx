import type { VersionInfo } from "@ampm/core";
import { Row, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { whenLabel } from "@/features/admin/when.format";

import type { ChangesTableProps } from "./changes-table";
import { PullCell } from "./pull-cell";
import { VersionCell } from "./version-cell";

/** Changes on a phone: what each brought and where it is by now, and one line under it with its two links and when. */
export function ChangeRows<Change extends VersionInfo>(props: ChangesTableProps<Change>) {
  const { changes, links, now, state } = props;
  return (
    <RowList>
      {changes.map((change) => (
        <Stack key={change.commit} gap={0} className="border-t border-subtle pt-3">
          <Row gap={3} align="start" justify="between">
            <Text weight="bold" className="min-w-0 flex-1">
              {change.subject}
            </Text>
            {state?.render(change)}
          </Row>
          <Row gap={3.5} align="center" wrap>
            <VersionCell version={change} links={links} />
            {change.pull === null ? null : <PullCell pull={change.pull} links={links} />}
            <Text tone="muted" className="text-md">
              {whenLabel(change.committedAt, now)}
            </Text>
          </Row>
        </Stack>
      ))}
    </RowList>
  );
}
