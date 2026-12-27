import { Link, Text } from "@ampm/ui";

import type { GitHubLinks } from "./github-links";

export interface PullCellProps {
  /** Null for a change that came without one. */
  readonly pull: number | null;
  readonly links: GitHubLinks | null;
}

/** The pull request a change came with, which opens it on GitHub. */
export function PullCell({ pull, links }: PullCellProps) {
  if (pull === null) return <Text tone="muted">None</Text>;
  if (!links) return <Text variant="data">{`#${pull}`}</Text>;
  return (
    <Link
      external
      href={links.pull(pull)}
      variant="standalone"
      textVariant="data"
      accessibilityLabel={`Pull request ${pull} on GitHub`}
    >
      {`#${pull}`}
    </Link>
  );
}
