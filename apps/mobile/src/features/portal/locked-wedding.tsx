import { useState, type ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import type { DemoContactKind } from "@ampm/core";
import {
  Button,
  CheckList,
  Columns,
  Photo,
  Row,
  Screen,
  Stack,
  Text,
  type PressTarget,
} from "@ampm/ui";

import { DemoContactSheet } from "@/features/demo/demo-contact-sheet";
import { usePageLink } from "@/navigation/use-page-link";

import { useAppointment } from "./use-appointment";

/** What opens with the wedding, one line per function's colour. */
const INSIDE = [
  "Every function, venue and timing",
  "Designs and menus to approve",
  "Vendors picked for you to choose from",
  "Guests, rooms and travel",
] as const;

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

/** The four functions as their own pages show them: mehendi, haldi, sangeet and the wedding. */
const FUNCTION_PHOTOS = ["arches", "tree2", "mandap", "pavilion"] as const;

function FunctionPhotos() {
  return (
    <Row gap={2} className="md:gap-4">
      {FUNCTION_PHOTOS.map((name) => (
        <Photo key={name} name={name} className="h-32 min-w-0 flex-1 rounded md:h-52 lg:h-112" />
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
        <Text>{about}</Text>
      </Stack>
      <CheckList items={INSIDE} />
      <Stack gap={5} className="md:items-start">
        <Button size="lg" {...ask} className="md:self-start" testID="wedding-talk">
          {button}
        </Button>
        {note ? (
          <Text variant="bodySmall" tone="muted">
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
      <Columns ratios={[1, 1]} gap={12} className="pt-2.5 lg:items-center">
        <FunctionPhotos />
        <WhatOpens ask={ask} isAppointed={isAppointed} />
      </Columns>
      <DemoContactSheet kind={asking} onClose={close} />
    </Screen>
  );
}
