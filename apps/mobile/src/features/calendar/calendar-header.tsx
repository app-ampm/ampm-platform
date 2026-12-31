import { Button, Row, ScreenHeader, SegmentedControl, Stack } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { periodSummary, periodTitle } from "./calendar.format";
import { CalendarChips } from "./calendar-chips";
import { CALENDAR_VIEWS, isCalendarView, isWithin } from "./calendar-period";
import type { CalendarState } from "./use-calendar";

export interface CalendarHeaderProps {
  readonly state: CalendarState;
  /** Opens the way to have it on one's own phone. */
  readonly onPhone: () => void;
}

interface StepsProps extends CalendarState {
  /** On a phone, where the words have no room. */
  readonly isShort: boolean;
}

/**
 * The month or the week before and after, and the way back to this one: first, since it comes and goes, and the
 * two beside it have to stay where the finger is.
 */
function Steps({ period, today, onStep, onToday, isShort }: StepsProps) {
  const what = period.view;
  return (
    <Row gap={2}>
      {isWithin(today, period) ? null : (
        <Button
          variant="secondary"
          size="sm"
          icon={isShort ? "calendar-check" : null}
          onPress={onToday}
          accessibilityLabel="Today"
          testID="calendar-today"
        >
          {isShort ? undefined : "Today"}
        </Button>
      )}
      <Button
        variant="secondary"
        size="sm"
        icon="chevron-left"
        accessibilityLabel={`The ${what} before`}
        onPress={() => onStep(-1)}
        testID="calendar-before"
      />
      <Button
        variant="secondary"
        size="sm"
        icon="chevron-right"
        accessibilityLabel={`The ${what} after`}
        onPress={() => onStep(1)}
        testID="calendar-after"
      />
    </Row>
  );
}

function ViewSwitch({ period, onView }: CalendarState) {
  return (
    <SegmentedControl
      accessibilityLabel="How much to show"
      options={CALENDAR_VIEWS}
      value={period.view}
      onChange={(value) => (isCalendarView(value) ? onView(value) : undefined)}
      testID="calendar-view"
    />
  );
}

function PhoneButton({ onPhone, isShort }: { onPhone: () => void; isShort: boolean }) {
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="smartphone"
      onPress={onPhone}
      accessibilityLabel="On your phone"
      className="self-center"
      testID="calendar-on-phone"
    >
      {isShort ? undefined : "On your phone"}
    </Button>
  );
}

/**
 * The calendar's header (ACalendar): the month or the week it shows and what is on in it, the ways to another,
 * the way to have it on one's own phone, and what of it to show.
 *
 *   <CalendarHeader state={state} onPhone={() => setOnPhone(true)} />
 */
export function CalendarHeader({ state, onPhone }: CalendarHeaderProps) {
  const { isDesktop } = useWindowClass();
  const { period, entries, today } = state;
  const title = periodTitle(period, today);
  const summary = entries ? periodSummary(entries, period, today) : null;
  const dates = title === period.title ? null : period.title;
  const words = { title, subtitle: [dates, summary].filter(Boolean).join(". ") || undefined };
  return (
    <Stack gap={isDesktop ? 4.5 : 3.5}>
      {isDesktop ? (
        <ScreenHeader
          {...words}
          actions={
            <Row gap={3}>
              <Steps {...state} isShort={false} />
              <ViewSwitch {...state} />
              <PhoneButton onPhone={onPhone} isShort={false} />
            </Row>
          }
        />
      ) : (
        <>
          <ScreenHeader {...words} trailing={<PhoneButton onPhone={onPhone} isShort />} />
          <Row gap={3} justify="between" wrap>
            <ViewSwitch {...state} />
            <Steps {...state} isShort />
          </Row>
        </>
      )}
      <CalendarChips {...state} />
    </Stack>
  );
}
