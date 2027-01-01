import { useClientFunctions } from "@ampm/api-client";
import { capitalised, countWord, type ClientWeddingView } from "@ampm/core";
import { ScreenHeader } from "@ampm/ui";

import { ProgrammeButtons } from "@/features/files/programme-buttons";

import { standingFunctions } from "./family-function.format";
import { weddingSubtitle } from "./own-wedding.format";

/** "Four functions", "One function". */
const howMany = (count: number): string =>
  count === 1 ? "One function" : `${capitalised(countWord(count))} functions`;

/**
 * Over the family's functions (AFunctions): how many there are, when and where, and all of them for their calendar.
 *
 *   <FunctionsTitle wedding={wedding} />
 */
export function FunctionsTitle({ wedding }: { readonly wedding: ClientWeddingView }) {
  const items = useClientFunctions(wedding.id).data?.items ?? [];
  const count = standingFunctions(items).length;
  return (
    <ScreenHeader
      size="display"
      title={count === 0 ? "Your functions" : howMany(count)}
      subtitle={weddingSubtitle(wedding)}
      actions={
        count > 0 ? (
          <ProgrammeButtons
            projectId={wedding.id}
            functionId={null}
            name="the whole programme"
            hasPdf={false}
            calendarLabel="Add to my calendar"
          />
        ) : undefined
      }
    />
  );
}
