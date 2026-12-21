import { useState } from "react";
import { View } from "react-native";

import type { NotificationTemplate } from "@ampm/core";
import { Button, Row, SegmentedControl, Stack, Text } from "@ampm/ui";

import {
  definedChannels,
  placeholderWords,
  templateChannelLabel,
  templatePlaceholders,
  withWords,
  type TemplateChannel,
  type TemplateEntry,
} from "./notification-templates.format";

/** The words as the reader gets them: a heading when the way out has one, then the message. */
function Bubble({
  heading,
  text,
}: {
  readonly heading?: string | undefined;
  readonly text: string;
}) {
  return (
    <View className="gap-1.5 rounded-lg rounded-br-xs bg-surface-inset px-4 py-3">
      {heading ? <Text weight="extrabold">{withWords(heading)}</Text> : null}
      <Text>{withWords(text)}</Text>
    </View>
  );
}

/** The email's own page, for whoever changes it: folded away, since the words above are the message. */
function EmailHtml({ html }: { readonly html: string }) {
  const [isOpen, setOpen] = useState(false);
  return (
    <Stack gap={2} align="start">
      <Button variant="link" size="sm" onPress={() => setOpen(!isOpen)} testID="template-html">
        {isOpen ? "Hide the HTML" : "See the HTML"}
      </Button>
      {isOpen ? (
        <Text variant="data" tone="muted">
          {html}
        </Text>
      ) : null}
    </Stack>
  );
}

function WhatsappWords({ template }: { readonly template: NotificationTemplate["whatsapp"] }) {
  if (!template) return null;
  const parts = template.params.map(withWords).join(", ");
  return (
    <Stack gap={2}>
      <Bubble heading={template.providerTemplateId} text={parts || "Nothing to fill in"} />
      <Text tone="muted" className="text-md">
        WhatsApp keeps the words, under this name. AMPM fills in the parts, in this order.
      </Text>
    </Stack>
  );
}

interface ChannelProps {
  readonly channel: TemplateChannel;
  readonly template: NotificationTemplate;
}

function ChannelWords({ channel, template }: ChannelProps) {
  if (channel === "email" && template.email) {
    return (
      <Stack gap={2}>
        <Bubble heading={template.email.subject} text={template.email.text} />
        <EmailHtml html={template.email.html} />
      </Stack>
    );
  }
  if (channel === "sms" && template.sms) return <Bubble text={template.sms.text} />;
  if (channel === "whatsapp") return <WhatsappWords template={template.whatsapp} />;
  if (channel === "push" && template.push) {
    return <Bubble heading={template.push.title} text={template.push.body} />;
  }
  return null;
}

/** The parts AMPM fills in for each reader, as outlined pills. */
function FilledIn({ names }: { readonly names: readonly string[] }) {
  if (names.length === 0) return null;
  return (
    <Stack gap={2}>
      <Text tone="muted" weight="bold" className="text-md">
        AMPM fills in
      </Text>
      <Row gap={2} wrap>
        {names.map((name) => (
          <View key={name} className="rounded-full border border-strong px-3.5 py-1.5">
            <Text weight="bold" className="text-md">
              {placeholderWords(name)}
            </Text>
          </View>
        ))}
      </Row>
    </Stack>
  );
}

export interface MessageContentProps {
  readonly entry: TemplateEntry;
}

/**
 * What one message says (Admin-Messages): a switch between the ways it goes out when it has more than
 * one, the words as they read, and the parts AMPM fills in for each reader. Mount it with the message's
 * key, so a new one opens on its first way out.
 *
 *   <MessageContent key={entry.key} entry={entry} />
 */
export function MessageContent({ entry }: MessageContentProps) {
  const channels = definedChannels(entry.template);
  const [chosen, setChosen] = useState<string | undefined>(channels[0]);
  const channel = channels.find((option) => option === chosen) ?? channels[0];
  if (!channel) {
    return <Text tone="muted">Every way out is off, so nobody gets this message.</Text>;
  }
  return (
    <Stack gap={4}>
      {channels.length > 1 ? (
        <SegmentedControl
          options={channels.map((value) => ({ value, label: templateChannelLabel(value) }))}
          value={channel}
          onChange={setChosen}
          scrollable
          accessibilityLabel="How it goes out"
          testID="template-channels"
        />
      ) : (
        <Text weight="bold">{templateChannelLabel(channel)}</Text>
      )}
      <ChannelWords channel={channel} template={entry.template} />
      <FilledIn names={templatePlaceholders(entry.template)} />
    </Stack>
  );
}
