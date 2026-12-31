import { usePhoneStanding } from "@ampm/api-client";

import { NotePanel } from "@/components/note-panel";

export interface WorksHereProps {
  /** What of the page is on the phone, and what becomes of a press on it. */
  readonly text: string;
}

/**
 * Says of a page of the day that it goes on without a signal (ADoorCheck, D-412). Only on a phone that keeps a wedding
 * just now: a browser keeps none, so it is told nothing of the kind.
 *
 *   <WorksHere text="The guest list is on your phone. What you press goes out when the signal is back." />
 */
export function WorksHere({ text }: WorksHereProps) {
  const opens = usePhoneStanding()?.opens ?? 0;
  if (opens === 0) return null;
  return <NotePanel icon="check" title="Works without a signal" text={text} testID="works-here" />;
}
