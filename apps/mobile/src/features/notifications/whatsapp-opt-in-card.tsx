import { useWhatsappOptIn, useWhatsappOptOut } from "@ampm/api-client";
import { formatDay, WHATSAPP_CONSENT_NOTICE, type WhatsappOptIn } from "@ampm/core";
import { Button, Card, Stack, Text, useToast } from "@ampm/ui";

import { saveFailure } from "./preferences.format";

/** Says a refused or failed change, in the API's words when it gives a reason. */
function useFailureToast() {
  const toast = useToast();
  return (failure: Error) => toast.show({ title: saveFailure(failure), tone: "danger" });
}

/** Opted in: since when, and the way out. */
function OptedIn({ whatsapp }: { readonly whatsapp: WhatsappOptIn }) {
  const optOut = useWhatsappOptOut();
  const onError = useFailureToast();
  const since = whatsapp.optedInAt ? ` on ${formatDay(whatsapp.optedInAt)}` : "";
  return (
    <Stack gap={3}>
      <Text tone="muted">{`You opted in${since}. Turn WhatsApp off for any topic above, or opt out here.`}</Text>
      <Button
        variant="ghost"
        size="sm"
        loading={optOut.isPending}
        onPress={() => optOut.mutate(undefined, { onError })}
        testID="whatsapp-opt-out"
      >
        Opt out of WhatsApp
      </Button>
    </Stack>
  );
}

/** Not opted in: the notice, word for word, and agreeing to it; or why it cannot be offered yet. */
function NotOptedIn({ hasMobile }: { readonly hasMobile: boolean }) {
  const optIn = useWhatsappOptIn();
  const onError = useFailureToast();
  if (!hasMobile) {
    return (
      <Text tone="muted" testID="whatsapp-no-mobile">
        WhatsApp needs a mobile number on your account. Ask your AMPM contact to add one.
      </Text>
    );
  }
  return (
    <Stack gap={3}>
      <Text testID="whatsapp-notice">{WHATSAPP_CONSENT_NOTICE.text}</Text>
      <Button
        variant="secondary"
        loading={optIn.isPending}
        onPress={() => optIn.mutate(WHATSAPP_CONSENT_NOTICE.version, { onError })}
        testID="whatsapp-opt-in"
      >
        I agree, send me WhatsApp messages
      </Button>
    </Stack>
  );
}

/**
 * CP-39's WhatsApp opt-in (U-10, D-212): the consent notice and agreeing to it, which the API records
 * with the notice's version; once opted in, since when and opting out. Clients and demo prospects only.
 */
export function WhatsappOptInCard({ whatsapp }: { readonly whatsapp: WhatsappOptIn }) {
  return (
    <Card testID="whatsapp-card">
      <Stack gap={2}>
        <Text variant="heading" accessibilityRole="header">
          WhatsApp
        </Text>
        {whatsapp.optedIn ? (
          <OptedIn whatsapp={whatsapp} />
        ) : (
          <NotOptedIn hasMobile={whatsapp.hasMobile} />
        )}
      </Stack>
    </Card>
  );
}
