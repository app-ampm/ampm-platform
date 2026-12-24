import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import type { ClientWeddingView } from "@ampm/core";
import { Button, Columns, Screen, ScreenHeader } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { UnsavedSheet } from "@/components/unsaved-sheet";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { RequestFields, RequestPromise, RequestSend } from "./request-fields";
import { RequestList } from "./request-list";
import { NEW_REQUEST, requestHref } from "./requests.format";
import { useNewRequest, type NewRequestForm } from "./use-new-request";

const NOTHING_CHOSEN = {};

/** Its name, and the way to ask where the form is not beside the list. */
function Heading() {
  const link = usePageLink();
  const { isWide, isDesktop } = useWindowClass();
  const ask = (
    <Button icon="plus" {...link(NEW_REQUEST)} testID="requests-new">
      New
    </Button>
  );
  return (
    <ScreenHeader
      size="display"
      title={isWide ? "Ask for anything" : "Your requests"}
      subtitle={
        isWide
          ? "Bigger than a chat message. We check what it changes, then come back to you."
          : undefined
      }
      trailing={isDesktop ? undefined : ask}
    />
  );
}

interface DeskRequestsProps {
  readonly hasMany: boolean;
  readonly form: NewRequestForm;
}

/** A desk: the list, and the form beside it (Portal-Requests). */
function DeskRequests({ hasMany, form }: DeskRequestsProps) {
  const { isRailExpanded } = useWindowClass();
  return (
    // The form is wide enough for its three kinds to be read, on a tablet on its side too.
    <Columns ratios={[isRailExpanded ? 1.85 : 1.4, 1]} gap={5.5} align="start">
      <RequestList hasMany={hasMany} />
      <Panel title="A new request">
        <RequestFields form={form} />
        <RequestSend form={form} />
        <RequestPromise form={form} hasFace={false} />
      </Panel>
    </Columns>
  );
}

export interface RequestsScreenProps {
  readonly weddings: readonly ClientWeddingView[];
  readonly tabBar?: ReactNode;
}

/**
 * CP-36 (App-Requests, Portal-Requests): what the family has asked AMPM and where each one stands, with the
 * way to ask for something else, a page of its own on a phone and beside the list at a desk.
 *
 *   <RequestsScreen weddings={weddings} tabBar={<AppTabBar />} />
 */
export function RequestsScreen({ weddings, tabBar }: RequestsScreenProps) {
  const router = useRouter();
  const link = usePageLink();
  const { isDesktop } = useWindowClass();
  // Held here, so a tablet turned on its side and back keeps what was written.
  const form = useNewRequest(weddings, NOTHING_CHOSEN, (id) => router.push(requestHref(id)));
  const hasMany = weddings.length > 1;
  return (
    <Screen width="split" tabBar={tabBar} header={<Heading />} testID="requests-screen">
      {isDesktop ? (
        <DeskRequests hasMany={hasMany} form={form} />
      ) : (
        <RequestList hasMany={hasMany} ask={{ label: "Ask for something", ...link(NEW_REQUEST) }} />
      )}
      <UnsavedSheet {...form.page} />
    </Screen>
  );
}
