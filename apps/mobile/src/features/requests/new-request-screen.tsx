import { useRouter } from "expo-router";

import type { ClientWeddingView } from "@ampm/core";
import { Card, Screen, ScreenHeader, useLayoutAt } from "@ampm/ui";

import { UnsavedSheet } from "@/components/unsaved-sheet";
import { useBackTo } from "@/navigation/use-back-to";

import { RequestFields, RequestPromise, RequestSend } from "./request-fields";
import { ASK_LEAD, ASK_TITLE } from "./requests-screen";
import { REQUESTS, requestHref, type AskAbout } from "./requests.format";
import { useNewRequest } from "./use-new-request";

export interface NewRequestScreenProps {
  readonly weddings: readonly ClientWeddingView[];
  /** What the page it was opened from knows already. */
  readonly about: AskAbout;
}

/**
 * CP-36's form as a page of its own (ARequests' ivory card): what it is about and what they would like, with Send at a
 * phone's foot, over the keyboard, and in the card where there is room. A desk has it beside the list, and here when it
 * was opened from a function. A way back that asks before words are lost, and no tab bar. At `/portal/wedding/requests/new`.
 *
 *   <NewRequestScreen weddings={weddings} about={{ functionId, kind: "change_request" }} />
 */
export function NewRequestScreen({ weddings, about }: NewRequestScreenProps) {
  const router = useRouter();
  const back = useBackTo(REQUESTS);
  const isWide = useLayoutAt("md");
  const form = useNewRequest(weddings, about, (id) => router.replace(requestHref(id)));
  return (
    <Screen
      width="content"
      header={<ScreenHeader size="display" title={ASK_TITLE} subtitle={ASK_LEAD} onBack={back} />}
      footer={isWide ? undefined : <RequestSend form={form} />}
      testID="new-request"
    >
      <Card tone="ivory" className="gap-5 p-5 md:px-9 md:py-8">
        <RequestFields form={form} />
        {isWide ? <RequestSend form={form} /> : null}
      </Card>
      <RequestPromise form={form} />
      <UnsavedSheet {...form.page} />
    </Screen>
  );
}
