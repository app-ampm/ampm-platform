import { NotePanel } from "@/components/note-panel";

/**
 * What opens the team's home when nobody waits and no list holds anything.
 *
 *   <EveryoneAnswered />
 */
export function EveryoneAnswered() {
  return (
    <NotePanel
      icon="check"
      title="Everyone has an answer"
      text="Nobody is waiting on us right now."
      testID="home-all-answered"
    />
  );
}
