import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { formatNearDay, type GuestLink } from "@ampm/core";
import { DataTable, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useRoomForAllColumns } from "@/features/hotels-admin/use-room-for-all-columns";

import { linkMark, linkSpoken, untilWords } from "./guest-links.format";
import { CopyLink, linkActionOf, RowButton } from "./link-actions";
import { LinkSheet, type LinkAsking } from "./link-sheet";

/** One line of the table: whose link it is, and the link once there is one. */
export interface LinkLine {
  readonly key: string;
  readonly title: string;
  readonly link: GuestLink | null;
  /** Makes the first one, where there is none. */
  readonly make?: ReactNode;
  readonly testID: string;
}

type Column = DataTableColumn<LinkLine>;

/** What a cell has for a link nobody opened, or nobody made. */
const NOTHING = "—";

const nameColumn = (header: string): Column => ({
  key: "name",
  header,
  width: 140,
  grow: true,
  render: ({ title, testID }) => (
    <View testID={testID}>
      <Text weight="semibold" tone="primary" className="text-md">
        {title}
      </Text>
    </View>
  ),
});

/** Where it stands, and when it was last opened where that has no column of its own. */
const standsColumn = (now: Date, hasOpened: boolean): Column => ({
  key: "link",
  header: "Link",
  width: 152,
  render: ({ link }) => (
    <View className="gap-0.5">
      <StatusMark {...(link ? linkMark(link) : { label: "No link yet", tone: "neutral" })} />
      {!hasOpened && link?.lastOpenedAt ? (
        <Text tone="muted" className="text-sm">
          {formatNearDay(link.lastOpenedAt, now)}
        </Text>
      ) : null}
    </View>
  ),
});

const openedColumn = (now: Date): Column => ({
  key: "opened",
  header: "Last opened",
  width: 124,
  render: ({ link }) => (
    <Text tone={link?.lastOpenedAt ? "body" : "muted"} className="text-md">
      {link?.lastOpenedAt ? formatNearDay(link.lastOpenedAt, now) : NOTHING}
    </Text>
  ),
});

/** Where it stands, when it was last opened and until when it works. */
const factColumns = (now: Date, hasOpened: boolean): readonly Column[] => [
  standsColumn(now, hasOpened),
  ...(hasOpened ? [openedColumn(now)] : []),
  {
    key: "until",
    header: "Works until",
    width: 124,
    render: ({ link }) => (
      <Text tone={link ? "body" : "muted"} className="text-md">
        {link ? untilWords(link, now) : NOTHING}
      </Text>
    ),
  },
];

interface OpenLink {
  readonly id: string;
  /** What it asks at once, for a button that names one thing to do. */
  readonly asking: LinkAsking | null;
}

interface ActionProps {
  readonly line: LinkLine;
  readonly canMake: boolean;
  readonly onOpen: (open: OpenLink) => void;
}

function LineAction({ line, canMake, onOpen }: ActionProps) {
  const { link, title, make } = line;
  const action = linkActionOf(link, canMake);
  if (link === null) return action === "make" ? make : null;
  if (action === "copy" && link.url !== null) {
    return (
      <CopyLink
        url={link.url}
        name={title}
        onFailed={() => onOpen({ id: link.id, asking: null })}
        testID={`link-copy-${link.id}`}
      />
    );
  }
  if (action !== "replace") return null;
  return (
    <RowButton
      label="New link"
      spoken={`Make a new link for ${title}`}
      onPress={() => onOpen({ id: link.id, asking: "replace" })}
      testID={`link-new-${link.id}`}
    />
  );
}

export interface LinksTableProps {
  readonly projectId: string;
  /** Over the names: "Household". */
  readonly heading: string;
  readonly lines: readonly LinkLine[];
  readonly testID: string;
}

/**
 * Links of a wedding as a table (ALinks): whose each is, how often it was opened, until when it works, and at the end
 * the one thing to do with it. A row opens the link's sheet.
 *
 *   <LinksTable projectId={projectId} heading="Household" lines={lines} testID="household-links" />
 */
export function LinksTable({ projectId, heading, lines, testID }: LinksTableProps) {
  const { canMake } = useGuestPermissions().links;
  const [open, setOpen] = useState<OpenLink | null>(null);
  const now = new Date();
  const hasOpened = useRoomForAllColumns();
  const doColumn: Column = {
    key: "do",
    header: "",
    width: 96,
    render: (line) => <LineAction line={line} canMake={canMake} onOpen={setOpen} />,
    holdsControl: ({ link }) => linkActionOf(link, canMake) !== null,
  };
  return (
    <>
      <TablePanel testID={testID}>
        <DataTable
          columns={[nameColumn(heading), ...factColumns(now, hasOpened), doColumn]}
          rows={lines}
          keyExtractor={({ key }) => key}
          rowLink={({ link }) =>
            link ? { onPress: () => setOpen({ id: link.id, asking: null }) } : undefined
          }
          rowAccessibilityLabel={({ link, title }) => (link ? linkSpoken(link, now) : title)}
        />
      </TablePanel>
      <LinkSheet
        projectId={projectId}
        link={lines.find(({ link }) => link !== null && link.id === open?.id)?.link ?? null}
        asking={open?.asking ?? null}
        onAsk={(asking) => setOpen((before) => before && { ...before, asking })}
        onClose={() => setOpen(null)}
      />
    </>
  );
}
