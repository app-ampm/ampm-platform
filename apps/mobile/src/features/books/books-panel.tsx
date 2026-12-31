import { useBooks } from "@ampm/api-client";
import {
  formatDayRange,
  isAppError,
  type BooksQuery,
  type BooksSum,
  type BooksSummary,
} from "@ampm/core";
import { Button, EmptyState, InternalPanel, QueryErrorState, Row, Section, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { CAN_SAVE_FILES } from "@/features/admin/download-file";
import { TableLoading } from "@/features/hotels-admin/table-card";
import { costText } from "@/features/wedding-budget/budget.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { isEmpty } from "./books-days";
import { useKeepBooks } from "./use-keep-books";

const fact = (
  key: string,
  label: string,
  { count, amount }: BooksSum,
  one: string,
  many: string,
): FactRow => ({
  key,
  label,
  value: costText(amount),
  detail: `${count} ${count === 1 ? one : many}`,
});

const factsOf = ({
  sent,
  received,
  moneyIn,
  moneyOut,
  costs,
}: BooksSummary): readonly FactRow[] => [
  fact("sent", "We invoiced", sent, "invoice to a client", "invoices to clients"),
  fact("received", "Invoiced to us", received, "from a hotel or vendor", "from hotels and vendors"),
  fact("in", "Money in", moneyIn, "payment", "payments"),
  fact("out", "Money out", moneyOut, "payment", "payments"),
  fact("costs", "Costs", costs, "thing we spent on", "things we spent on"),
];

function KeepRow({ days }: { readonly days: BooksQuery }) {
  const { keep, isKeeping } = useKeepBooks();
  if (!CAN_SAVE_FILES) {
    return (
      <Text tone="muted" testID="books-website">
        To download the file, open AMPM in a browser.
      </Text>
    );
  }
  return (
    <Row className="pt-1.5">
      <Button
        icon="download"
        loading={isKeeping}
        onPress={() => keep(days)}
        testID="books-download"
      >
        Download for Excel
      </Button>
    </Row>
  );
}

function BooksFailure({ error, onRetry }: { readonly error: Error; readonly onRetry: () => void }) {
  const goToSignIn = useGoToSignIn();
  if (isAppError(error) && error.code === "validation_failed") {
    return (
      <EmptyState title="Choose fewer days" description={error.message} testID="books-refused" />
    );
  }
  return (
    <QueryErrorState
      error={error}
      onRetry={onRetry}
      onSignIn={goToSignIn}
      signIn={{ title: "Sign in to see the books" }}
    />
  );
}

interface FileProps {
  readonly days: BooksQuery;
  /** Some costs are on an invoice too, and the file says which. */
  readonly hasInvoicedCosts: boolean;
}

/** The file itself: what is in it, and the page's one gold button. */
function BooksFile({ days, hasInvoicedCosts }: FileProps) {
  return (
    <Panel title="The Excel file" testID="books-file">
      <Text className="text-md">
        Every invoice, payment and cost of these days, for the accountant. Every download is written
        down.
      </Text>
      {hasInvoicedCosts ? (
        <Text className="text-md">
          Some costs are on an invoice to us too. The file says which, so the same money isn’t
          counted twice.
        </Text>
      ) : null}
      <KeepRow days={days} />
    </Panel>
  );
}

/**
 * What the books of some days come to, and beside it the file of them (D-343). Remount it for other days.
 *
 *   <BooksPanel days={{ from: "2026-04-01", to: "2027-03-31" }} />
 */
export function BooksPanel({ days }: { readonly days: BooksQuery }) {
  const books = useBooks(days);
  if (books.isPending) return <TableLoading testID="books-loading" />;
  if (books.isError)
    return <BooksFailure error={books.error} onRetry={() => void books.refetch()} />;
  const summary = books.data;
  if (isEmpty(summary)) {
    return (
      <EmptyState
        title="Nothing in these days"
        description="No invoice, payment or cost has a date in them."
        testID="books-empty"
      />
    );
  }
  return (
    <PageColumns
      look="close"
      testID="books-summary"
      main={
        <Section title={formatDayRange(days.from, days.to, { day: "written" })}>
          <InternalPanel look="page">
            <FactRows items={factsOf(summary)} />
          </InternalPanel>
        </Section>
      }
      side={<BooksFile days={days} hasInvoicedCosts={summary.invoicedCosts.count > 0} />}
    />
  );
}
