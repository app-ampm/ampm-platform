import { useState, type ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import type { DemoContactKind } from "@ampm/core";
import {
  ArchImage,
  Button,
  Columns,
  FunctionMark,
  Row,
  Screen,
  Stack,
  Text,
  useBreakpoint,
  useLayoutAt,
  type PressTarget,
  type WeddingFunction,
} from "@ampm/ui";

import { DemoContactSheet } from "@/features/demo/demo-contact-sheet";
import { usePageLink } from "@/navigation/use-page-link";

import { useAppointment } from "./use-appointment";

/** What opens with the wedding, one line per function's colour. */
const INSIDE: readonly { readonly mark: WeddingFunction; readonly text: string }[] = [
  { mark: "mehendi", text: "Every function, venue and timing" },
  { mark: "haldi", text: "Designs and menus to approve" },
  { mark: "sangeet", text: "Vendors picked for you to choose from" },
  { mark: "wedding", text: "Guests, rooms and travel" },
];

/** What the page says, before AMPM is appointed and while it sets the wedding up. */
const WORDS = {
  open: {
    title: "This opens when AMPM plans your wedding",
    text: "Finding the hotel comes first. Appoint AMPM and this tab becomes the whole wedding, in one place.",
    button: "Talk to AMPM about it",
    note: "No charge for asking. The fee is agreed with you first.",
  },
  appointed: {
    title: "We’re getting your wedding ready",
    text: "You said yes, and we’re setting it up. This tab becomes the whole wedding, in one place, and we’ll tell you when.",
    button: "Write to AMPM",
    note: null,
  },
} as const;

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

interface WhatOpensProps {
  readonly ask: PressTarget;
  readonly isAppointed: boolean;
}

function WhatOpens({ ask, isAppointed }: WhatOpensProps) {
  const { title, text: about, button, note } = WORDS[isAppointed ? "appointed" : "open"];
  return (
    <Stack gap={5}>
      <Stack gap={2.5}>
        <Text variant="title">{title}</Text>
        <Text tone="body">{about}</Text>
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
          {button}
        </Button>
        {note ? (
          <Text variant="bodySmall" tone="muted" className="text-center md:text-left">
            {note}
          </Text>
        ) : null}
      </Stack>
    </Stack>
  );
}

/**
 * The Wedding tab until AMPM is appointed (CP-01): what it becomes, and who to ask. From their yes until the wedding is
 * there it says that it is on its way.
 *
 *   <LockedWedding tabBar={<AppTabBar />} />
 */
export function LockedWedding({ tabBar }: { readonly tabBar?: ReactNode }) {
  const { ask, asking, close } = useAskAboutPlanning();
  const { isAppointed } = useAppointment();
  return (
    <Screen width="wide" tabBar={tabBar} testID="wedding-locked">
      <Columns ratios={[1, 1]} gap={5} className="pt-2.5 lg:items-center lg:pt-16">
        <FunctionArches />
        <WhatOpens ask={ask} isAppointed={isAppointed} />
      </Columns>
      <DemoContactSheet kind={asking} onClose={close} />
    </Screen>
  );
}
