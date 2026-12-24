import { formatDay, formatDayRange, TASK_TITLE_MAX, type WeddingChangeFacts } from "@ampm/core";

/** What a look at a large change is called, and what it says of the change. */
export interface ReviewWords {
  readonly title: string;
  readonly description: string;
}

type Facts<Kind extends WeddingChangeFacts["kind"]> = Extract<WeddingChangeFacts, { kind: Kind }>;
type Place = Facts<"main_hotel" | "function_venue">["before"];

const days = ({ dateFrom, dateTo }: Facts<"wedding_dates">["before"]): string =>
  formatDayRange(dateFrom, dateTo);

/** Where something was and is: "It was at the Lake Lawn. It is now at the Durbar Hall." */
function moved(before: Place, after: Place, said: (place: string) => string): string {
  const was = before ? `It was ${said(before.name)}. ` : "";
  return `${was}${after ? `It is now ${said(after.name)}.` : "Another is still to be chosen."}`;
}

/** A title no longer than a task takes. */
export const clipped = (title: string): string =>
  title.length > TASK_TITLE_MAX ? `${title.slice(0, TASK_TITLE_MAX - 1)}…` : title;

const CHECK = "Check that what you look after still works, and change what does not.";

function wordsOf(facts: WeddingChangeFacts): ReviewWords {
  switch (facts.kind) {
    case "wedding_dates":
      return {
        title: "the wedding has new dates",
        description: `It was ${days(facts.before)}. It is now ${days(facts.after)}.`,
      };
    case "main_hotel":
      return {
        title: "the main hotel has changed",
        description: moved(facts.before, facts.after, (name) => name),
      };
    case "function_date":
      return {
        title: `${facts.function.name} has a new day`,
        description: `It was on ${formatDay(facts.before)}. It is now on ${formatDay(facts.after)}.`,
      };
    case "function_venue":
      return {
        title: `${facts.function.name} has a new place`,
        description: moved(facts.before, facts.after, (name) => `at ${name}`),
      };
    case "budget_line":
      return {
        title: `the budget for ${facts.line.title} has changed`,
        description: `The family pays another amount for ${facts.line.title} now.`,
      };
    case "budget_total":
      return {
        title: "the budget has changed",
        description: "Several amounts of the budget have changed, and together they come to a lot.",
      };
    case "client_request":
      return {
        title: facts.request.title,
        description: `AMPM said yes to the family’s request #${facts.request.number}. It changes ${facts.line.title}.`,
      };
  }
}

/**
 * The words of the tasks a large change is given out as. What it comes to in money is on the pages of those who
 * read it, and never in a task, which everybody on the wedding may read.
 *
 * @example
 * reviewWords({ kind: "function_date", function, before: "2028-02-14", after: "2028-02-15" }).title;
 * // "Look again: Sangeet has a new day"
 */
export function reviewWords(facts: WeddingChangeFacts): ReviewWords {
  const { title, description } = wordsOf(facts);
  return {
    title: clipped(`Look again: ${title}`),
    description: `${description} ${CHECK}`,
  };
}
