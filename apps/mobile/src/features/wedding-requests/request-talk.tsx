import { useRequestNotes } from "@ampm/api-client";
import type { StaffClientRequestDetail } from "@ampm/core";
import { FilterChip, Row, Stack } from "@ampm/ui";

import { useKeptFlag } from "@/lib/kept-state";

import { canAnswer, RequestAnswer } from "./request-answer";
import { RequestNotes } from "./request-notes";
import { RequestSaid } from "./request-said";

export interface RequestTalkProps {
  readonly request: StaffClientRequestDetail;
}

/** How many notes there are, on the chip that shows them; nothing while there are none, or more than one page. */
function useNoteCount(requestId: string): number | undefined {
  const { items, hasMore } = useRequestNotes(requestId);
  return items.length === 0 || hasMore ? undefined : items.length;
}

/** To the family, or among the team: one of the two at a time, so nobody writes a note where they would read it. */
function AnswerOrNote({ request }: RequestTalkProps) {
  const [isNote, setIsNote] = useKeptFlag(`team-request-note-open-${request.id}`);
  const noteCount = useNoteCount(request.id);
  return (
    <Stack gap={5}>
      <Row gap={2} wrap>
        <FilterChip
          label="Answer them"
          selected={!isNote}
          onPress={() => setIsNote(false)}
          testID="request-to-family"
        />
        <FilterChip
          label="Note for the team"
          count={noteCount}
          selected={isNote}
          onPress={() => setIsNote(true)}
          testID="request-to-team"
        />
      </Row>
      {isNote ? <RequestNotes requestId={request.id} /> : <RequestAnswer request={request} />}
    </Stack>
  );
}

/**
 * What the family asked and all that was said since, and under it the answer or a note for the team (AReqTeam). A
 * request that takes no answer, or somebody who only reads, has the team's notes alone.
 *
 *   <RequestTalk request={request} />
 */
export function RequestTalk({ request }: RequestTalkProps) {
  return (
    <Stack gap={5}>
      <RequestSaid request={request} />
      {canAnswer(request) ? (
        <AnswerOrNote request={request} />
      ) : (
        <RequestNotes requestId={request.id} />
      )}
    </Stack>
  );
}
