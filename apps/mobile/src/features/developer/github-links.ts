/** Where things are on GitHub. */
export interface GitHubLinks {
  readonly repository: string;
  readonly commit: (id: string) => string;
  readonly pull: (number: number) => string;
  readonly branch: (name: string) => string;
}

/**
 * The addresses of a repository's pages, by its name there ("owner/name").
 *
 *   gitHubLinks(report.github.repository).pull(394); // "https://github.com/app-ampm/ampm-platform/pull/394"
 */
export function gitHubLinks(name: string): GitHubLinks {
  const repository = `https://github.com/${name.split("/").map(encodeURIComponent).join("/")}`;
  return {
    repository,
    commit: (id) => `${repository}/commit/${encodeURIComponent(id)}`,
    pull: (number) => `${repository}/pull/${number}`,
    branch: (branch) => `${repository}/tree/${encodeURIComponent(branch)}`,
  };
}
