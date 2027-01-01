import { useState } from "react";

import { useChangeGuestLink, type GuestLinkChange } from "@ampm/api-client";
import type { GuestLink } from "@ampm/core";
import { Button, DateInput, Row, Sheet, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { LinkToCopy } from "@/components/link-to-copy";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { lastDayWords, linkName, openedWords } from "./guest-links.format";

/** What asks once more before it is done, since the old link never opens again. */
export type LinkAsking = Extract<GuestLinkChange["what"], "replace" | "stop">;

interface AskWords {
  readonly title: string;
  readonly text: string;
  readonly confirm: string;
  readonly said: string;
}

const ASK: Readonly<Record<LinkAsking, AskWords>> = {
  replace: {
    title: "Make a new link?",
    text: "The one they have stops at once, and whoever has it can’t open it any more. Send them the new one.",
    confirm: "Make a new one",
    said: "The new link is ready",
  },
  stop: {
    title: "Stop this link?",
    text: "Whoever has it can’t open it any more. You can make a new one later.",
    confirm: "Stop it",
    said: "The link is stopped",
  },
};

function useLinkChanging(projectId: string, onClose: () => void) {
  const change = useChangeGuestLink(projectId);
  const send = useSheetChange(onClose);
  return {
    isPending: change.isPending,
    make: (wanted: GuestLinkChange, title: string): void => {
      if (!change.isPending) send(change, wanted, () => ({ title, tone: "success" }));
    },
  };
}

interface PartProps {
  readonly link: GuestLink;
  readonly change: ReturnType<typeof useLinkChanging>;
}

/** Another last day than the wedding's own, or the wedding's own again. */
function LastDay({ link, change }: PartProps) {
  const [day, setDay] = useState(link.lastDay ?? "");
  const isDay = day === "" || /^\d{4}-\d{2}-\d{2}$/u.test(day);
  const lastDay = day === "" ? null : day;
  return (
    <Stack gap={2}>
      <DateInput
        label="Last day it opens"
        value={day}
        onChange={setDay}
        helpText="Left empty, it opens until the wedding is over."
        testID="link-last-day"
      />
      <Button
        variant="secondary"
        size="sm"
        disabled={!isDay || lastDay === link.lastDay}
        loading={change.isPending}
        onPress={() => change.make({ what: "lastDay", id: link.id, lastDay }, "The day is saved")}
        className="self-start"
        testID="link-last-day-save"
      >
        Save the day
      </Button>
    </Stack>
  );
}

/** Its address, for one that opens, and whom it may go to. */
function Address({ link: { state, url, household } }: Pick<PartProps, "link">) {
  if (state !== "open" || url === null) return null;
  return (
    <Stack gap={2}>
      <LinkToCopy url={url} testID="link-copy" />
      <Text tone="muted" className="text-md">
        {household === null
          ? "Whoever opens it says who they are first, so it may go to many."
          : "It opens this household’s reply, so send it to them alone."}
      </Text>
    </Stack>
  );
}

function LinkParts({
  link,
  change,
  onAsk,
}: PartProps & { readonly onAsk: (asking: LinkAsking) => void }) {
  const { links } = useGuestPermissions();
  const isStopped = link.state === "stopped";
  return (
    <Stack gap={4.5}>
      <Address link={link} />
      <FactRows
        items={[
          { key: "until", label: "Opens until", value: lastDayWords(link) },
          { key: "opened", label: "So far", value: openedWords(link, new Date()) },
        ]}
      />
      {links.canChange && !isStopped ? <LastDay link={link} change={change} /> : null}
      {isStopped ? null : (
        <Row gap={5} wrap>
          {links.canMake ? (
            <Button variant="secondary" onPress={() => onAsk("replace")} testID="link-replace">
              Make a new one
            </Button>
          ) : null}
          {links.canChange ? (
            <Button variant="link" onPress={() => onAsk("stop")} testID="link-stop">
              Stop it
            </Button>
          ) : null}
        </Row>
      )}
    </Stack>
  );
}

export interface LinkSheetProps {
  readonly projectId: string;
  /** Null keeps the sheet closed. */
  readonly link: GuestLink | null;
  /** What it asks once more before it is done; null shows the link itself. */
  readonly asking: LinkAsking | null;
  readonly onAsk: (asking: LinkAsking | null) => void;
  readonly onClose: () => void;
}

/**
 * One link: its address to copy, how often it was opened, its last day, and the way to stop it or put another in its
 * place, which asks once more in the same sheet (TW-54).
 *
 *   <LinkSheet projectId={projectId} link={open} asking={asking} onAsk={setAsking} onClose={close} />
 */
export function LinkSheet({ projectId, link, asking, onAsk, onClose }: LinkSheetProps) {
  const change = useLinkChanging(projectId, onClose);
  const shown = useLast(link);
  const words = asking ? ASK[asking] : null;
  const confirm = (): void => {
    if (asking && shown) change.make({ what: asking, id: shown.id }, ASK[asking].said);
  };
  return (
    <Sheet
      open={link !== null}
      onClose={onClose}
      title={words?.title ?? (shown ? linkName(shown) : "")}
      footer={
        words ? (
          <Row gap={4} wrap>
            <Button loading={change.isPending} onPress={confirm} testID="link-confirm">
              {words.confirm}
            </Button>
            <Button variant="ghost" onPress={() => onAsk(null)} testID="link-keep">
              Keep it
            </Button>
          </Row>
        ) : undefined
      }
      testID="link-sheet"
    >
      {words ? <Text>{words.text}</Text> : null}
      {shown && !words ? (
        <LinkParts key={shown.id} link={shown} change={change} onAsk={onAsk} />
      ) : null}
    </Sheet>
  );
}
