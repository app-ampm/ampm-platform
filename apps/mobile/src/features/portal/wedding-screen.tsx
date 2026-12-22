import { useState, type ReactNode } from "react";

import { hasOwnWedding, useClientWeddings, useMe } from "@ampm/api-client";
import {
  ArchImage,
  Button,
  Columns,
  FunctionMark,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Stack,
  Text,
  useBreakpoint,
  useLayoutAt,
  type WeddingFunction,
  type PressTarget,
} from "@ampm/ui";

import { DemoContactSheet } from "@/features/demo/demo-contact-sheet";
import { OwnWeddingLoading } from "@/features/own-weddings/own-wedding-loading";
import { OwnWeddingScreen } from "@/features/own-weddings/own-wedding-screen";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";
import type { DemoContactKind } from "@ampm/core";

/** What opens with the wedding, one line per function's colour. */
const INSIDE: readonly { readonly mark: WeddingFunction; readonly text: string }[] = [
  { mark: "mehendi", text: "Every function, venue and timing" },
  { mark: "haldi", text: "Designs and menus to approve" },
  { mark: "sangeet", text: "Vendors picked for you to choose from" },
  { mark: "wedding", text: "Guests, rooms and travel" },
];

/** The board's arch (82 by 136) and the smallest phone it fits beside three others. */
const ARCH = { width: 82, height: 136 } as const;
const FULL_SIZE_FROM = 384;
const SMALL_ARCH = { width: 62, height: 103 } as const;
const LARGE_ARCH = { width: 128, height: 212 } as const;

/** The four functions in the arch, side by side. */
function FunctionArches() {
  const isDesktop = useLayoutAt("lg");
  const { width } = useBreakpoint();
  const size = isDesktop ? LARGE_ARCH : width >= FULL_SIZE_FROM ? ARCH : SMALL_ARCH;
  return (
    <Row gap={2} className="justify-between md:justify-start md:gap-4">
      {INSIDE.map(({ mark }) => (
        <ArchImage key={mark} scene={mark} edge="gold" {...size} />
      ))}
    </Row>
  );
}

/** Opens the conversation: a client's live chat, or a demo prospect's question to AMPM (D-222). */
function useAskAboutPlanning() {
  const link = usePageLink();
  const me = useMe();
  const [asking, setAsking] = useState<DemoContactKind | null>(null);
  const isDemo = me.data?.principal.type === "demo";
  return {
    ask: isDemo ? { onPress: () => setAsking("question") } : link("/portal/chat/new"),
    asking,
    close: () => setAsking(null),
  };
}

function WhatOpens({ ask }: { readonly ask: PressTarget }) {
  return (
    <Stack gap={5}>
      <Stack gap={2.5}>
        <Text variant="title">This opens when AMPM plans your wedding</Text>
        <Text tone="body">
          Finding the hotel comes first. Appoint AMPM and this tab becomes the whole wedding, in one
          place.
        </Text>
      </Stack>
      <Stack gap={1.5}>
        {INSIDE.map(({ mark, text }) => (
          <Row key={mark} gap={3} className="min-h-touch">
            <FunctionMark of={mark} size="lg" />
            <Text weight="semibold" className="flex-1">
              {text}
            </Text>
          </Row>
        ))}
      </Stack>
      <Stack gap={5} className="md:items-start">
        <Button size="lg" {...ask} className="md:self-start" testID="wedding-talk">
          Talk to AMPM about it
        </Button>
        <Text variant="bodySmall" tone="muted" className="text-center md:text-left">
          No charge for asking. The fee is agreed with you first.
        </Text>
      </Stack>
    </Stack>
  );
}

/** Until AMPM is appointed (CP-01): what the tab becomes, and who to ask. */
function LockedWedding({ tabBar }: { readonly tabBar?: ReactNode }) {
  const { ask, asking, close } = useAskAboutPlanning();
  return (
    <Screen width="wide" tabBar={tabBar} testID="wedding-locked">
      <Columns ratios={[1, 1]} gap={5} className="pt-2.5 lg:items-center lg:pt-16">
        <FunctionArches />
        <WhatOpens ask={ask} />
      </Columns>
      <DemoContactSheet kind={asking} onClose={close} />
    </Screen>
  );
}

export interface WeddingScreenProps {
  /** The one the address names; without it, the wedding that is under way. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * The Wedding tab, `/portal/wedding`: the client's own wedding once AMPM plans it (CP-21, D-315), and before
 * that what the tab becomes. `/me` and their weddings say which, so nobody whose wedding is under way is
 * shown the locked page while they load or when they don't.
 *
 *   <WeddingScreen weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function WeddingScreen({ weddingId, tabBar }: WeddingScreenProps) {
  const me = useMe();
  const weddings = useClientWeddings();
  const goToSignIn = useGoToSignIn();
  const isOnOne = hasOwnWedding(me.data);
  const failed = me.isError ? me : isOnOne && weddings.isError ? weddings : null;
  if (failed) {
    return (
      <Screen width="wide" tabBar={tabBar} header={<ScreenHeader title="Your wedding" />}>
        <QueryErrorState
          error={failed.error}
          onRetry={() => void failed.refetch()}
          onSignIn={goToSignIn}
        />
      </Screen>
    );
  }
  if (me.isPending || (isOnOne && weddings.isPending)) {
    return (
      <Screen width="split" tabBar={tabBar}>
        <OwnWeddingLoading />
      </Screen>
    );
  }
  const items = weddings.data?.items ?? [];
  if (!isOnOne || items.length === 0) return <LockedWedding tabBar={tabBar} />;
  return <OwnWeddingScreen weddings={items} weddingId={weddingId} tabBar={tabBar} />;
}
