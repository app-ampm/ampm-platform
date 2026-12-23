import { useState } from "react";

import type { RequestType } from "@ampm/core";

import { aboutFields } from "@/features/requests/ask.format";

export interface What {
  readonly kind: RequestType;
  readonly setKind: (kind: RequestType) => void;
  /** Null while it is about nothing in particular. */
  readonly aboutKey: string | null;
  /** One pressed again is let go. */
  readonly toggleAbout: (key: string) => void;
  /** A function belongs to one wedding, so choosing another lets it go; a topic stays. */
  readonly forgetFunction: () => void;
  /** The same, as the API takes it. */
  readonly asSent: { readonly requestType: RequestType } & ReturnType<typeof aboutFields>;
}

/**
 * What kind of request it is and what it is about, wherever the team says so: writing one down, making one of a
 * chat's message, and putting one right.
 *
 *   const what = useWhat({ kind: "question", aboutKey: "hotel" });
 *   write.mutate({ projectId, description, ...what.asSent });
 */
export function useWhat(start: Pick<What, "kind" | "aboutKey">): What {
  const [kind, setKind] = useState(start.kind);
  const [aboutKey, setAboutKey] = useState(start.aboutKey);
  return {
    kind,
    setKind,
    aboutKey,
    toggleAbout: (key) => setAboutKey((current) => (current === key ? null : key)),
    forgetFunction: () =>
      setAboutKey((current) => (aboutFields(current).functionId === null ? current : null)),
    asSent: { requestType: kind, ...aboutFields(aboutKey) },
  };
}
