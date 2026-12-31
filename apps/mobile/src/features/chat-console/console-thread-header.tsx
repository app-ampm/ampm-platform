import type { ConversationView } from "@ampm/core";
import { Button, Row, ScreenHeader, Section } from "@ampm/ui";

import { settledLabel, waitingFor } from "./console.format";
import { TakeButton } from "./take-button";

export interface ConsoleThreadHeaderProps {
  readonly conversation: ConversationView;
  /** Back to the queue: on a phone and a tablet, where the chat has the page to itself. */
  readonly onBack?: (() => void) | undefined;
  /** Opens who the client is in a sheet, where no column shows it. */
  readonly onShowClient?: (() => void) | undefined;
}

/** "Booking a visit. Waiting 12 minutes", or where it stands once nobody waits: "Booking a visit. Closed". */
function aboutLine(conversation: ConversationView): string {
  const standing = waitingFor(conversation, new Date()) ?? settledLabel(conversation);
  return [conversation.subject, standing].filter(Boolean).join(". ");
}

function ShowClient({
  conversation,
  onShowClient,
}: Pick<ConsoleThreadHeaderProps, "conversation" | "onShowClient">) {
  if (!onShowClient) return null;
  return (
    <Button
      variant="secondary"
      icon="info"
      accessibilityLabel={`About ${conversation.accountName}`}
      onPress={onShowClient}
      testID="console-show-client"
    />
  );
}

/**
 * Who is writing, what about and how long they have waited (AConsole), with "I’ll take it" in gold while nobody has the
 * chat: beside it at a desk, across the page on a phone.
 *
 *   <ConsoleThreadHeader conversation={conversation} onBack={back} onShowClient={show} />
 */
export function ConsoleThreadHeader(props: ConsoleThreadHeaderProps) {
  const { conversation, onBack } = props;
  const words = { title: conversation.accountName, testID: "console-thread-heading" };
  const about = aboutLine(conversation);
  if (!onBack) {
    return (
      <Section
        {...words}
        lead={about}
        trailing={
          <Row gap={2.5}>
            <TakeButton conversation={conversation} />
            <ShowClient {...props} />
          </Row>
        }
      />
    );
  }
  return (
    <>
      <ScreenHeader
        {...words}
        titleClassName="text-3xl md:text-4xl"
        subtitle={about}
        onBack={onBack}
        backLabel="Inbox"
        trailing={<ShowClient {...props} />}
      />
      <TakeButton conversation={conversation} isFullWidth />
    </>
  );
}
