import { WHATSAPP_WEBHOOK_PATH, type ProviderKeySetView } from "@ampm/core";
import { Stack, Text } from "@ampm/ui";

import { LinkToCopy } from "@/components/link-to-copy";
import { env } from "@/lib/env";

import { REPORT_WORDS } from "./keys.words";

/** What Meta's reports take: the first signs them, the second is asked for when the address is entered. */
const NEEDED = ["appSecret", "verifyToken"];

/**
 * Where Meta reports what became of a WhatsApp message (D-439). It shows once both of its keys are saved: Meta tries the
 * address as it is entered, and without them AMPM would turn it away.
 *
 *   <ReportAddress view={whatsapp} />
 */
export function ReportAddress({ view: { parts } }: { readonly view: ProviderKeySetView }) {
  const isReady = NEEDED.every((needed) =>
    parts.some(({ name, shown }) => name === needed && shown !== null),
  );
  if (!isReady) return <Text tone="muted">{REPORT_WORDS.missing}</Text>;
  return (
    <Stack gap={2}>
      <Text variant="label">{REPORT_WORDS.title}</Text>
      <LinkToCopy
        url={`${env.EXPO_PUBLIC_API_URL}${WHATSAPP_WEBHOOK_PATH}`}
        testID="developer-whatsapp-address"
      />
      <Text tone="muted" className="text-md">
        {REPORT_WORDS.help}
      </Text>
    </Stack>
  );
}
