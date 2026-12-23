import { formatDay } from "@ampm/core";
import { Button, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { OpenLinkButton, type LinkMint } from "@/features/hotels-admin/open-link-button";

export interface PaperPanelProps {
  readonly title: string;
  /** The paper's newest version, or null while nothing is attached. */
  readonly paper: { readonly versionNumber: number; readonly addedAt: string } | null;
  /** What it is, for the open button's spoken name. */
  readonly name: string;
  /** Mints its 15-minute link: each press is a link of its own. */
  readonly link: {
    readonly isPending: boolean;
    readonly mutate: (given: undefined, callbacks: Parameters<LinkMint["mutate"]>[1]) => void;
  };
  /** Left out for someone who may not attach one. */
  readonly attach?: { readonly choose: () => void; readonly isPending: boolean } | undefined;
  readonly testID: string;
}

type CopyProps = Pick<PaperPanelProps, "name" | "link" | "testID"> & {
  readonly paper: NonNullable<PaperPanelProps["paper"]>;
};

function NewestCopy({ paper, name, link, testID }: CopyProps) {
  return (
    <Row gap={3} justify="between">
      <Stack className="min-w-0 flex-1">
        <Text weight="bold">{`Version ${paper.versionNumber}`}</Text>
        <Text tone="muted" className="text-md">{`Attached ${formatDay(paper.addedAt)}`}</Text>
      </Stack>
      <OpenLinkButton
        link={{
          isPending: link.isPending,
          mutate: (_id, callbacks) => link.mutate(undefined, callbacks),
        }}
        id=""
        inBrowser
        name={name}
        testID={`${testID}-open`}
      />
    </Row>
  );
}

/**
 * A paper AMPM keeps, each copy as a version of its own: when the newest was attached, the way to open it, and to
 * attach a newer one for whoever may.
 *
 *   <PaperPanel title="The paper" paper={contract.file} name={contract.title} link={link} testID="contract-file" />
 */
export function PaperPanel({ title, paper, name, link, attach, testID }: PaperPanelProps) {
  return (
    <Panel title={title} testID={testID}>
      {paper ? (
        <NewestCopy paper={paper} name={name} link={link} testID={testID} />
      ) : (
        <Text tone="muted">
          {attach ? "Nothing attached yet. A PDF, or a picture of it." : "Nothing attached yet."}
        </Text>
      )}
      {attach ? (
        <Row>
          <Button
            variant={paper ? "ghost" : "secondary"}
            size="sm"
            icon="paperclip"
            loading={attach.isPending}
            onPress={attach.choose}
            testID={`${testID}-attach`}
          >
            {paper ? "Attach a newer version" : "Attach it"}
          </Button>
        </Row>
      ) : null}
    </Panel>
  );
}
