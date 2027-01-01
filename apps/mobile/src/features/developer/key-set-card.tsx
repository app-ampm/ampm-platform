import { useState } from "react";

import type { ProviderKeySetView } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { KeySetSheet } from "./key-set-sheet";
import { fieldWords, KEY_SETS, keySetStatus, savedWords, shownWords } from "./keys.words";
import { RemoveKeysSheet } from "./remove-keys-sheet";
import { ReportAddress } from "./report-address";

export interface KeySetCardProps {
  readonly view: ProviderKeySetView;
  readonly asksForCode: boolean;
}

type OpenSheet = (sheet: "change" | "remove") => void;

/** Paste or change; and, for what was pasted here, take it away again. */
function KeyActions({
  view,
  open,
}: {
  readonly view: ProviderKeySetView;
  readonly open: OpenSheet;
}) {
  const { set, source } = view;
  const { name } = KEY_SETS[set];
  const isSet = source !== "none";
  return (
    <Row gap={3} wrap>
      <Button
        variant="secondary"
        onPress={() => open("change")}
        accessibilityLabel={`${isSet ? "Change" : "Paste"} keys for ${name}`}
        testID={`developer-keys-${set}-change`}
      >
        {isSet ? "Change keys" : "Paste keys"}
      </Button>
      {source === "portal" ? (
        <Button
          variant="link"
          onPress={() => open("remove")}
          accessibilityLabel={`Remove keys for ${name}`}
          testID={`developer-keys-${set}-remove`}
        >
          Remove
        </Button>
      ) : null}
    </Row>
  );
}

/** What there is of a set: each part, a secret by its end. */
const keyRows = ({ set, parts }: ProviderKeySetView) =>
  parts.map(({ name, shown }) => ({
    key: `${set}-${name}`,
    label: fieldWords(set, name).label,
    value: shownWords(set, name, shown),
  }));

/** One provider: whether its keys are there, how each ends, and the way to change them. */
export function KeySetCard({ view, asksForCode }: KeySetCardProps) {
  const [sheet, setSheet] = useState<"change" | "remove" | null>(null);
  const close = (): void => setSheet(null);
  const { set, source } = view;
  const { name, provider, use } = KEY_SETS[set];
  const saved = savedWords(view);
  return (
    <Panel
      title={`${name}: ${provider}`}
      trailing={<StatusMark {...keySetStatus(view)} />}
      testID={`developer-keys-${set}`}
    >
      <Text className="text-md">{use}</Text>
      {source === "none" ? null : <FactRows items={keyRows(view)} />}
      {set === "whatsapp" && source !== "none" ? <ReportAddress view={view} /> : null}
      {saved ? (
        <Text tone="muted" className="text-md">
          {saved}
        </Text>
      ) : null}
      <KeyActions view={view} open={setSheet} />
      <KeySetSheet view={view} {...{ asksForCode, close }} isOpen={sheet === "change"} />
      <RemoveKeysSheet set={set} {...{ asksForCode, close }} isOpen={sheet === "remove"} />
    </Panel>
  );
}
