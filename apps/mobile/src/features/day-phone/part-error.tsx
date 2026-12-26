import { isUnanswered } from "@ampm/api-client";
import { SectionError, type SectionErrorProps } from "@ampm/ui";

import { useIsCutOff } from "./use-is-cut-off";

/**
 * Why a part of a wedding's page couldn't be read. On a phone that is cut off it says nothing: the page has one line for
 * all of them (`NeedsSignal`), and the strip over it says that there is no signal.
 *
 *   if (late.isError && !late.data) return <PartError title="What is late" error={late.error} onRetry={retry} />;
 */
export function PartError(props: SectionErrorProps) {
  const isCutOff = useIsCutOff();
  return isCutOff && isUnanswered(props.error) ? null : <SectionError {...props} />;
}
