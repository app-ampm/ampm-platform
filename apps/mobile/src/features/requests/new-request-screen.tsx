import { useRouter } from "expo-router";

import type { ClientWeddingView } from "@ampm/core";
import { Card, Screen, ScreenHeader, Stack } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { UnsavedSheet } from "@/components/unsaved-sheet";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { RequestFields, RequestPromise, RequestSend } from "./request-fields";
import { REQUESTS, requestHref, type AskAbout } from "./requests.format";
import { useNewRequest } from "./use-new-request";

const TITLE = "Ask for anything";

export interface NewRequestScreenProps {
  readonly weddings: readonly ClientWeddingView[];
  /** What the page it was opened from knows already. */
  readonly about: AskAbout;
}

/**
 * CP-36's form as a page of its own (App-NewRequest): what it is about, what they would like, and Send at the
 * foot. A desk has it beside the list, and here when it was opened from a function. A way back that asks
 * before words are lost, and no tab bar. At `/portal/wedding/requests/new`.
 *
 *   <NewRequestScreen weddings={weddings} about={{ functionId, kind: "change_request" }} />
 */
export function NewRequestScreen({ weddings, about }: NewRequestScreenProps) {
  const router = useRouter();
  const back = useBackTo(REQUESTS);
  const { isWide } = useWindowClass();
  const form = useNewRequest(weddings, about, (id) => router.replace(requestHref(id)));
  const header = isWide ? (
    <Stack gap={3}>
      <BackLink label="Back" onPress={back} />
      <ScreenHeader size="display" title={TITLE} />
    </Stack>
  ) : (
    <ScreenHeader title={TITLE} onBack={back} />
  );
  return (
    <Screen
      width="content"
      header={header}
      footer={isWide ? undefined : <RequestSend form={form} />}
      testID="new-request"
    >
      <Card tone="paper" className="gap-4 p-4.5 md:rounded-3xl md:px-7 md:py-6">
        <RequestFields form={form} />
        {isWide ? <RequestSend form={form} /> : null}
      </Card>
      <RequestPromise form={form} hasFace />
      <UnsavedSheet {...form.page} />
    </Screen>
  );
}
