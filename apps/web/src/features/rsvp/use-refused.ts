import { useCallback, useState } from "react";

import { noticeOf, type RsvpNotice } from "./flow";
import { useRsvpSite } from "./rsvp-provider";

/** What the last call was refused with: over the page, or on one of its fields. */
export interface Refused {
  readonly notice: RsvpNotice | null;
  readonly errors: Readonly<Record<string, string>>;
}

const NOTHING: Refused = { notice: null, errors: {} };

/**
 * Keeps what a page's own calls are refused with. What is about the link or the session goes to the flow, and shows
 * nothing here. `fields` are those the page shows; a refusal of any other (the bot check) is a notice.
 *
 *   const { refused, onError, clear } = useRefused(["name", "phone"]);
 *   find.mutate(claim, { onError });
 */
export function useRefused(fields: readonly string[] = []) {
  const { take } = useRsvpSite().flow;
  const [refused, setRefused] = useState(NOTHING);
  const known = fields.join();
  const onError = useCallback(
    (error: unknown) => {
      const refusal = take(error);
      if (refusal === null) setRefused(NOTHING);
      else if (refusal.kind === "field" && known.split(",").includes(refusal.field))
        setRefused({ notice: null, errors: { [refusal.field]: refusal.message } });
      else setRefused({ notice: noticeOf(refusal, Date.now()), errors: {} });
    },
    [take, known],
  );
  const setErrors = useCallback(
    (errors: Refused["errors"]) => setRefused({ notice: null, errors }),
    [],
  );
  return { refused, onError, setErrors };
}
