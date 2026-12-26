/** What of a wedding its place in the picker goes by. */
interface Dated {
  readonly dateFrom: string;
  readonly dateTo: string;
}

/**
 * The weddings still to come, the soonest first, and after them those whose last day has passed, the latest first. One
 * that is over stays under way until AMPM closes it, and is not the one a page of guests should open on.
 *
 *   weddingsInOrder(weddings, indiaDay(new Date()))[0]; // the next wedding
 */
export function weddingsInOrder<T extends Dated>(weddings: readonly T[], today: string): T[] {
  const soonest = [...weddings].sort((one, other) => one.dateFrom.localeCompare(other.dateFrom));
  const isOver = ({ dateTo }: T): boolean => dateTo < today;
  return [...soonest.filter((wedding) => !isOver(wedding)), ...soonest.filter(isOver).toReversed()];
}
