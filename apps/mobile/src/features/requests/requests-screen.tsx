import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import type { ClientWeddingView } from "@ampm/core";
import { Button, Screen, ScreenHeader, Stack, Text, useLayoutAt } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { UnsavedSheet } from "@/components/unsaved-sheet";
import { mainWedding } from "@/features/own-weddings/own-wedding.format";
import { OwnWeddingTabs } from "@/features/own-weddings/own-wedding-tabs";
import { usePageLink } from "@/navigation/use-page-link";

import { RequestFields, RequestPromise, RequestSend } from "./request-fields";
import { RequestList } from "./request-list";
import { NEW_REQUEST, requestHref } from "./requests.format";
import { useAsked } from "./use-asked";
import { useNewRequest, type NewRequestForm } from "./use-new-request";

const NOTHING_CHOSEN = {};
export const ASK_TITLE = "Ask for something";
export const ASK_LEAD = "Anything you’d like changed, answered or arranged";

/** A desk's form, beside the list, and under it who checks what is sent (ARequests). */
const AskForm = ({ form }: { readonly form: NewRequestForm }) => (
  <>
    <Panel tone="ivory" title={ASK_TITLE}>
      <RequestFields form={form} />
      <RequestSend form={form} />
    </Panel>
    <RequestPromise form={form} />
  </>
);

/** On a phone the form is a page of its own: the way to it, under the list. */
function AskCard() {
  const link = usePageLink();
  return (
    <Panel tone="ivory" title={ASK_TITLE}>
      <Text className="text-md">
        Bigger than a chat message. We check what it changes, then come back to you.
      </Text>
      <Button size="lg" fullWidth {...link(NEW_REQUEST)} testID="requests-new">
        New request
      </Button>
    </Panel>
  );
}

export interface RequestsScreenProps {
  readonly weddings: readonly ClientWeddingView[];
  /** The one it was opened from, whose other parts stand over the list; their main one when the address names none. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * CP-36 (ARequests): what the family has asked AMPM and where each one stands, with the way to ask for something else, a
 * page of its own on a phone and beside the list at a desk. One of the parts of their wedding, though it lists what they
 * asked about every one.
 *
 *   <RequestsScreen weddings={weddings} weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function RequestsScreen({ weddings, weddingId, tabBar }: RequestsScreenProps) {
  const router = useRouter();
  const link = usePageLink();
  const isDesk = useLayoutAt("lg");
  // Held here, so a tablet turned on its side and back keeps what was written.
  const form = useNewRequest(weddings, NOTHING_CHOSEN, (id) => router.push(requestHref(id)));
  const asked = useAsked();
  // With nothing asked yet, the list says how to begin.
  const askCard = asked.isNone ? null : <AskCard />;
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={
        <Stack gap={4} className="md:pb-2 lg:gap-6 lg:pb-4">
          <ScreenHeader size="display" title="Requests" subtitle={ASK_LEAD} />
          <OwnWeddingTabs
            projectId={weddingId ?? mainWedding(weddings)?.id ?? ""}
            section="requests"
          />
        </Stack>
      }
      testID="requests-screen"
    >
      <PageColumns
        main={
          <RequestList
            asked={asked}
            hasMany={weddings.length > 1}
            ask={
              isDesk ? undefined : { label: ASK_TITLE, ...link(NEW_REQUEST), variant: "primary" }
            }
          />
        }
        side={isDesk ? <AskForm form={form} /> : askCard}
      />
      <UnsavedSheet {...form.page} />
    </Screen>
  );
}
