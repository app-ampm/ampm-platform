import type { PrincipalType } from "@ampm/core";
import { Button, Card, Icon, Row, Stack, Text } from "@ampm/ui";

import { usePhonePush, type PhonePush } from "./use-phone-push";
import { usePushSwitch } from "./use-push-switch";

/** What each audience would hear about. */
function offerCopy(audience: PrincipalType | null): { title: string; body: string } {
  return audience === "staff"
    ? {
        title: "Hear about new work on this phone",
        body: "AMPM can tell you when a hotel enquiry or a lead comes in, a client answers a proposal, or a follow-up is due.",
      }
    : {
        title: "Know when AMPM replies",
        body: "AMPM can tell you on this phone when we answer a message, your hotel request moves on, or your plan changes.",
      };
}

function OfferActions({ phone }: { readonly phone: PhonePush }) {
  const { turnOn, notNow, isBusy } = usePushSwitch(phone);
  return (
    <Row gap={2}>
      <Button variant="secondary" size="sm" loading={isBusy} onPress={turnOn} testID="push-turn-on">
        Turn on
      </Button>
      <Button
        variant="ghost"
        size="sm"
        disabled={isBusy}
        onPress={notNow}
        accessibilityHint="You can turn notifications on later under Notification preferences"
        testID="push-not-now"
      >
        Not now
      </Button>
    </Row>
  );
}

function Offer({ phone }: { readonly phone: PhonePush }) {
  const { title, body } = offerCopy(phone.audience);
  return (
    <Card testID="push-offer">
      <Stack gap={3}>
        <Row gap={2} align="center">
          <Icon name="bell" size="sm" tone="highlight" />
          <Text variant="eyebrow">Notifications</Text>
        </Row>
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        <Text variant="bodySmall" tone="muted">
          {`${body} Notifications never show names, hotels or prices.`}
        </Text>
        <OfferActions phone={phone} />
      </Stack>
    </Card>
  );
}

/**
 * Explains notifications before the phone asks (W8 slice 8c-2, D-246): what the person would hear about,
 * Turn on, which brings up the system's prompt, and Not now, which puts the card away on this phone. On
 * the home screens and the inbox; nothing shows on the web, while AMPM's pushes are off, or once
 * answered.
 *
 *   <PushOfferCard />
 */
export function PushOfferCard() {
  const phone = usePhonePush();
  return phone.isOffered ? <Offer phone={phone} /> : null;
}
