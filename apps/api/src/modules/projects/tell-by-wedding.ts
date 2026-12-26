/** Something that happened in a wedding, which its team hears of once. */
export interface Untold {
  readonly id: string;
  readonly projectId: string;
}

/**
 * Tells of what happened wedding by wedding, however much it is, and answers how many weddings heard. The claim on the
 * rows comes before the word goes out, so a run that is repeated tells nobody twice.
 *
 * @example
 * await tellByWedding(rows, { claim: (ids) => drops.claim(ids, now), tell: (id) => notices.dropped(id) });
 */
export async function tellByWedding(
  rows: readonly Untold[],
  {
    claim,
    tell,
  }: {
    /** False when another run had them first. */
    readonly claim: (ids: readonly string[]) => Promise<boolean>;
    readonly tell: (projectId: string, count: number) => Promise<void>;
  },
): Promise<number> {
  const byWedding = new Map<string, string[]>();
  for (const { id, projectId } of rows) {
    byWedding.set(projectId, [...(byWedding.get(projectId) ?? []), id]);
  }
  let told = 0;
  for (const [projectId, ids] of byWedding) {
    if (!(await claim(ids))) continue;
    await tell(projectId, ids.length);
    told += 1;
  }
  return told;
}
