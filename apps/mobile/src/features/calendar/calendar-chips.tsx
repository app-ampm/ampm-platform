import { FilterChip, ScrollRow } from "@ampm/ui";

import { CALENDAR_SHOWS } from "./calendar.format";
import type { CalendarState } from "./use-calendar";

export type CalendarChipsProps = Pick<
  CalendarState,
  "show" | "counts" | "weddings" | "weddingId" | "onShow" | "onWedding"
>;

/**
 * What of the calendar is shown (Admin-Calendar): all of it or one kind, each with how many, and after them the
 * weddings with something on, to see one alone. One wedding is no choice.
 *
 *   <CalendarChips {...state} />
 */
export function CalendarChips(props: CalendarChipsProps) {
  const { show: shown, counts, weddings, weddingId, onShow, onWedding } = props;
  const isChoice = weddings.length > 1 || weddingId !== null;
  return (
    <ScrollRow bleeds accessibilityLabel="What to show" testID="calendar-shows">
      {CALENDAR_SHOWS.map(({ show, label }) => (
        <FilterChip
          key={show}
          label={label}
          count={counts?.[show]}
          selected={show === shown}
          onPress={() => onShow(show)}
          testID={`calendar-show-${show}`}
        />
      ))}
      {isChoice
        ? weddings.map((wedding) => (
            <FilterChip
              key={wedding.id}
              kind="filter"
              className="self-center"
              label={wedding.name}
              selected={wedding.id === weddingId}
              onPress={() => onWedding(wedding)}
              testID={`calendar-wedding-${wedding.id}`}
            />
          ))
        : null}
    </ScrollRow>
  );
}
