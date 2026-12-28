import type { VersionInfo } from "@ampm/core";
import { Link, Text } from "@ampm/ui";

import type { GitHubLinks } from "./github-links";
import { shortCommit } from "./updates.words";

export interface VersionCellProps {
  readonly version: Pick<VersionInfo, "commit"> | null;
  /** Null while the server hasn't said which repository it is. */
  readonly links: GitHubLinks | null;
}

/** A version by its short name, which opens it on GitHub. */
export function VersionCell({ version, links }: VersionCellProps) {
  if (!version) return <Text tone="muted">Not known</Text>;
  const name = shortCommit(version.commit);
  if (!links) return <Text variant="data">{name}</Text>;
  return (
    <Link
      external
      href={links.commit(version.commit)}
      variant="standalone"
      textVariant="data"
      accessibilityLabel={`Version ${name} on GitHub`}
    >
      {name}
    </Link>
  );
}
