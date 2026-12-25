import type { ReactNode } from "react";

import {
  DataTable,
  InternalPanel,
  LoadMore,
  SectionError,
  Select,
  Skeleton,
  Stack,
  Text,
  useLayoutAt,
} from "@ampm/ui";
import type { PaymentsView } from "@ampm/core";

import { ListPart } from "@/components/list-part";
import { PhoneRow, type PhoneRowProps } from "@/components/phone-row";
import { RowList } from "@/components/row-list";
import { TablePanel } from "@/components/table-panel";

import type { OwedListProps } from "./owed-list";
import { countIn, OWED_VIEWS } from "./owed.format";

/** What a phone's row says of one payment. */
export type OwedRow = Pick<PhoneRowProps, "title" | "detail" | "standing" | "isAlert" | "trailing">;

export interface OwedPartProps<Item> extends OwedListProps<Item> {
  readonly rowOf: (item: Item) => OwedRow;
  /** AMPM's own amounts, which no client sees. */
  readonly isInternal?: boolean | undefined;
  readonly partID: string;
}

type Listed = { readonly id: string };

/** Which of them to show, with how many each holds, beside the heading. */
function ShowPick<Item>({ view, onView, views, title, testID }: OwedPartProps<Item>) {
  return (
    <Select<PaymentsView>
      look="pill"
      label="Show"
      value={view}
      isOn={view === "paid"}
      options={OWED_VIEWS.map((option) => {
        const count = countIn(views, option.view);
        return {
          value: option.view,
          label: option.label,
          description: count === undefined ? undefined : count === 0 ? "None" : `${count} of them`,
        };
      })}
      onChange={onView}
      sheetTitle={title}
      testID={`${testID}-show`}
    />
  );
}

function Loaded<Item extends Listed>(props: OwedPartProps<Item>) {
  const { list, columns, linkTo, summaryOf, rowOf, testID } = props;
  const isWide = useLayoutAt("md");
  return (
    <Stack gap={4}>
      {isWide ? (
        <TablePanel>
          <DataTable
            columns={columns}
            rows={list.items}
            keyExtractor={({ id }) => id}
            rowLink={linkTo}
            rowAccessibilityLabel={summaryOf}
            testID={`${testID}-table`}
          />
        </TablePanel>
      ) : (
        <RowList>
          {list.items.map((item, index) => (
            <PhoneRow
              key={item.id}
              {...rowOf(item)}
              press={linkTo(item)}
              label={summaryOf(item)}
              isFirst={index === 0}
              testID={`${testID}-row-${item.id}`}
            />
          ))}
        </RowList>
      )}
      <LoadMore
        hasMore={list.hasMore}
        loading={list.isLoadingMore}
        failed={list.loadMoreError}
        onLoadMore={list.loadMore}
        testID={`${testID}-more`}
      />
    </Stack>
  );
}

function Body<Item extends Listed>(props: OwedPartProps<Item>): ReactNode {
  const { title, list, none, testID } = props;
  if (list.isPending) return <Skeleton className="h-24 w-full" testID={`${testID}-loading`} />;
  if (list.isError) return <SectionError title={title} error={list.error} onRetry={list.refetch} />;
  if (list.items.length === 0) return <Text tone="muted">{none}</Text>;
  return <Loaded {...props} />;
}

/**
 * One of the two lists of what is owed over every wedding, on the page in the team's new look: its heading, which of
 * them to show, then a table at a desk and short rows on a phone.
 *
 *   <OwedPart partID="owed-clients" title="From clients" view={view} onView={setView} rowOf={rowOf} … />
 */
export function OwedPart<Item extends Listed>(props: OwedPartProps<Item>) {
  const { title, isInternal, partID, testID } = props;
  return (
    <ListPart title={title} trailing={<ShowPick {...props} />} testID={partID}>
      <Stack testID={testID}>
        {isInternal ? (
          <InternalPanel look="page">
            <Body {...props} />
          </InternalPanel>
        ) : (
          <Body {...props} />
        )}
      </Stack>
    </ListPart>
  );
}
