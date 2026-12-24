import type { RequestType } from "@ampm/core";

import { AboutField } from "@/features/requests/about-field";
import type { AboutChoice } from "@/features/requests/ask.format";
import { KindField } from "@/features/requests/kind-field";

import type { What } from "./use-what";

const KINDS: readonly RequestType[] = ["question", "change_request", "support"];

export interface WhatFieldsProps {
  readonly what: What;
  readonly choices: readonly AboutChoice[];
  /** Fewer where the wedding no longer takes a change. */
  readonly kinds?: readonly RequestType[] | undefined;
}

/**
 * What kind of request it is and what it is about, in the team's words.
 *
 *   <WhatFields what={what} choices={useAboutChoices(wedding.id)} />
 */
export function WhatFields({ what, choices, kinds = KINDS }: WhatFieldsProps) {
  return (
    <>
      <KindField label="What it is" kinds={kinds} kind={what.kind} onKind={what.setKind} />
      <AboutField
        label="What it’s about"
        choices={choices}
        chosenKey={what.aboutKey}
        onToggle={what.toggleAbout}
      />
    </>
  );
}
