import type { GitHubReport, ServerReport } from "@ampm/core";
import { Link, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Fold } from "@/components/fold";
import { whenLabel } from "@/features/admin/when.format";

import { gitHubLinks, type GitHubLinks } from "./github-links";
import type { Known } from "./knowledge";
import { MainChanges } from "./main-changes";
import { OldReport } from "./old-report";
import { OpenPulls } from "./open-pulls";
import { PanelPart } from "./panel-part";
import { SystemPanel } from "./system-panel";
import { TestsTable } from "./tests-table";
import { testsWords, versionLine } from "./updates.words";

interface OpenProps {
  readonly href: string;
  readonly what: string;
}

function Open({ href, what }: OpenProps) {
  return (
    <Link external href={href} variant="standalone" accessibilityLabel={`Open ${what} on GitHub`}>
      Open
    </Link>
  );
}

interface FactsOf {
  readonly report: ServerReport;
  readonly github: GitHubReport;
  readonly links: GitHubLinks;
  readonly now: Date;
}

function factsOf({ report, github, links, now }: FactsOf): readonly FactRow[] {
  const { latest } = report;
  const { repository, branch, tests, fetchedAt } = github;
  return [
    {
      ...{ key: "repository", label: "Repository", value: repository },
      trailing: <Open href={links.repository} what="the repository" />,
    },
    {
      ...{ key: "branch", label: "Branch", value: branch },
      detail: "Only what is merged into it can go live",
      trailing: <Open href={links.branch(branch)} what="the branch" />,
    },
    {
      ...{ key: "newest", label: "Newest change", value: latest?.subject ?? null },
      detail: latest ? versionLine(latest) : undefined,
      trailing: latest ? (
        <Open href={links.commit(latest.commit)} what="the newest change" />
      ) : undefined,
    },
    {
      ...{ key: "tests", label: "Its tests" },
      value:
        report.checks === "unknown"
          ? "GitHub hasn’t said"
          : testsWords(tests, report.checks === "running"),
    },
    {
      ...{ key: "fetched", label: "Last read" },
      value: fetchedAt ? whenLabel(fetchedAt, now) : null,
    },
  ];
}

/** The tests one by one: in sight while they run or when one failed, folded once all is well. */
function Tests({ github: { tests } }: Pick<FactsOf, "github">) {
  if (tests.length === 0) return null;
  const isWell = tests.every(({ state }) => state === "passed" || state === "skipped");
  if (isWell) {
    return (
      <Fold label={`See all ${tests.length} tests`} testID="developer-tests">
        <TestsTable tests={tests} />
      </Fold>
    );
  }
  return (
    <PanelPart title="Tests of the newest version" testID="developer-tests-open">
      <TestsTable tests={tests} />
    </PanelPart>
  );
}

/** The repository AMPM is made in: its newest version, the tests of it, what went in lately and what is still open. */
export function GitHubSystem({ known, now }: { readonly known: Known; readonly now: Date }) {
  const { report } = known.board;
  const github = report?.github;
  if (!report || !github) {
    return (
      <SystemPanel system="github" known={known} now={now}>
        <Text tone="muted">
          The server hasn’t said anything of GitHub yet. It does so within a minute or two of an
          update.
        </Text>
      </SystemPanel>
    );
  }
  const links = gitHubLinks(github.repository);
  return (
    <SystemPanel system="github" known={known} now={now}>
      <OldReport board={known.board} now={now} />
      <FactRows items={factsOf({ report, github, links, now })} />
      <Tests github={github} />
      <MainChanges report={report} github={github} links={links} now={now} />
      <OpenPulls pulls={github.pulls} links={links} now={now} />
    </SystemPanel>
  );
}
