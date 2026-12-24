import { useEffect, useState } from "react";

import { hasDayPassed, isIsoDate } from "@ampm/core";

/** What is wrong with the day; nothing with an empty one, which leaves it to the setting. */
function dayFault(day: string, validUntil: string | null): string | undefined {
  if (day === "") return undefined;
  if (!isIsoDate(day)) return "Choose a day, or leave it empty";
  if (hasDayPassed(day, new Date())) return "That day has already passed";
  const isTooLate = validUntil !== null && day > validUntil;
  return isTooLate ? "The offer ends before that day. Choose an earlier one" : undefined;
}

/**
 * The day a family is asked to answer by, as a sheet that asks them takes it: emptied each time the sheet
 * opens, which leaves it to the usual time, and its fault shown once it has kept the question from going.
 * `validUntil` is the last day of an offer, which no answer may come after.
 *
 *   const { day, setDay, errorText, isFine } = useAnswerDay(open, proposal.validUntil);
 */
export function useAnswerDay(open: boolean, validUntil: string | null = null) {
  const [day, setDay] = useState("");
  const [showsFault, setShowsFault] = useState(false);
  useEffect(() => {
    if (!open) return;
    setDay("");
    setShowsFault(false);
  }, [open]);
  const fault = dayFault(day, validUntil);
  const isFine = (): boolean => {
    setShowsFault(fault !== undefined);
    return fault === undefined;
  };
  return { day, setDay, errorText: showsFault ? fault : undefined, isFine };
}
