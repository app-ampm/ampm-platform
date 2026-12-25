import { useState, type ReactNode } from "react";

import { Screen, ScreenHeader, Stack } from "@ampm/ui";

import { useFinanceHome } from "@/features/finance/use-finance-home";
import { ReportsFrame } from "@/features/reports/reports-frame";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { daysFaults, daysOf, type BooksSpan } from "./books-days";
import { BooksDaysRow } from "./books-days-row";
import { BooksPanel } from "./books-panel";

function Books() {
  const [span, setSpan] = useState<BooksSpan>("this_year");
  // The days are counted when they are chosen, so that nothing is asked for again as the clock moves.
  const [days, setDays] = useState(() => daysOf("this_year", new Date()));
  const choose = (next: BooksSpan): void => {
    setSpan(next);
    // Days of their own begin with the ones that were on show.
    if (next !== "other") setDays(daysOf(next, new Date()));
  };
  const isWhole = Object.keys(daysFaults(days)).length === 0;
  return (
    <Stack gap={4.5}>
      <BooksDaysRow span={span} onSpan={choose} days={days} onDays={setDays} />
      {isWhole ? <BooksPanel days={days} /> : null}
    </Stack>
  );
}

/**
 * AMPM's books for its accountant (architecture §10, D-343): which days, what they come to, and an Excel file of every
 * invoice, payment and cost in them. Finance and the Super Admin.
 *
 *   <BooksScreen tabBar={<AppTabBar />} />
 */
export function BooksScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const isListed = useIsListed(useWindowClass().isWide);
  const back = useBackTo(useFinanceHome());
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title="For the accountant"
          subtitle="Every invoice, payment and cost, in one Excel file"
          onBack={isListed ? undefined : back}
        />
      }
      testID="books"
    >
      <ReportsFrame isTheirs={({ takesBooks }) => takesBooks}>{() => <Books />}</ReportsFrame>
    </Screen>
  );
}
