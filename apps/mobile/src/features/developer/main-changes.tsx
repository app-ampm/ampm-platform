import { useState } from "react";

import type { GitHubReport, ServerReport } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { ChangesTable } from "./changes-table";
import type { GitHubLinks } from "./github-links";
import { PanelPart } from "./panel-part";
import type { MainChange } from "./phone-changes";

const SHOWN = 10;

export interface MainChangesProps {
  readonly report: ServerReport;
  readonly github: GitHubReport;
  readonly links: GitHubLinks;
  readonly now: Date;
}

/** What went into main lately, and how far of it is live. */
export function MainChanges({ report, github, links, now }: MainChangesProps) {
  const [shows, setShows] = useState(SHOWN);
  const { changes, branch } = github;
  const live = changes.findIndex(({ commit }) => commit === report.server?.commit);
  const stateOf = (change: MainChange) => {
    const at = changes.indexOf(change);
    if (live === -1) return <Text tone="muted">Not known</Text>;
    if (at < live) return <StatusMark label="Not live yet" tone="warning" />;
    return at === live ? (
      <StatusMark label="Live now" tone="success" />
    ) : (
      <Text tone="muted">Live</Text>
    );
  };
  return (
    <PanelPart title={`Latest changes on ${branch}`} testID="developer-main">
      <ChangesTable
        changes={changes.slice(0, shows)}
        links={links}
        now={now}
        state={{ header: "Where it is", render: stateOf }}
      />
      {changes.length > shows ? (
        <Row>
          <Button
            variant="secondary"
            size="sm"
            icon="chevron-down"
            onPress={() => setShows(shows + 2 * SHOWN)}
            testID="developer-main-more"
          >
            Show older changes
          </Button>
        </Row>
      ) : null}
    </PanelPart>
  );
}
