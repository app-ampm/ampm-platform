import { useGuestCallFigures, useHomesToCall } from "@ampm/api-client";
import type { GuestCallFigures } from "@ampm/core";
import { Button, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { NotePanel } from "@/components/note-panel";
import { Panel } from "@/components/panel";
import { homesWords } from "@/features/guest-messages/guest-messages.format";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";

/** What came of the links that went out. */
function SentPanel({ figures }: { readonly figures: GuestCallFigures }) {
  const { linksSent, linksOpened, repliedOnline, notReached } = figures;
  const facts = [
    { key: "answered", label: "Answered", value: String(repliedOnline) },
    { key: "opened", label: "Opened", value: String(linksOpened) },
    { key: "never", label: "Never opened", value: String(linksSent - linksOpened) },
    { key: "missed", label: "Didn’t arrive", value: String(notReached) },
  ];
  return (
    <Panel title={`${linksSent} sent`} testID="links-sent">
      <FactRows isNarrow items={facts} />
    </Panel>
  );
}

interface CallPanelProps {
  readonly homes: number;
  /** How many never opened the link they were sent. */
  readonly unopened: number;
  readonly onCalls: () => void;
}

/** What to do about those who stay quiet: ring them. */
function CallPanel({ homes, unopened, onCalls }: CallPanelProps) {
  const listed = `${homesWords(homes)} ${homes === 1 ? "is" : "are"} on the list to call`;
  return (
    <Panel
      tone="ivory"
      title={unopened > 0 ? `${unopened} never opened theirs` : `${homesWords(homes)} to call`}
      testID="links-to-call"
    >
      <Text className="text-md">
        {unopened > 0
          ? `${listed}: those who stay quiet, and those no message reached.`
          : "They stay quiet, or no message reached them."}
      </Text>
      <Button size="lg" fullWidth className="mt-1.5" onPress={onCalls} testID="links-see-calls">
        See the calls
      </Button>
    </Panel>
  );
}

export interface LinksSideProps {
  readonly projectId: string;
  /** Shows whom to call. */
  readonly onCalls: () => void;
}

function CountedSide({ projectId, onCalls }: LinksSideProps) {
  const figures = useGuestCallFigures(projectId).data;
  const homes = useHomesToCall(projectId, "now").first?.counts.now ?? 0;
  const unopened = figures ? figures.linksSent - figures.linksOpened : 0;
  return (
    <>
      {figures && figures.linksSent > 0 ? <SentPanel figures={figures} /> : null}
      {homes > 0 ? <CallPanel homes={homes} unopened={unopened} onCalls={onCalls} /> : null}
    </>
  );
}

/**
 * Beside the households' links (ALinks): what came of those that were sent, and whom to call, for whoever may read the
 * calls. The counts are of the whole wedding, whichever links the table shows.
 *
 *   <LinksSide projectId={projectId} onCalls={() => setView("calls")} />
 */
export function LinksSide(props: LinksSideProps) {
  const { calls } = useGuestPermissions();
  return calls.canRead ? <CountedSide {...props} /> : null;
}

/** Beside the links many share: where one may go. */
export function SharedNote() {
  return (
    <NotePanel
      icon="users"
      title="One link for many"
      text="For a family group or a printed card. Whoever opens one says who they are first."
      testID="shared-note"
    />
  );
}
