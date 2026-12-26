import {
  KEPT_OWN_WEDDINGS_PATH,
  keptOwnPartsFor,
  keptOwnPath,
  keptOwnUnder,
  ownFunctionPath,
} from "@ampm/api-client";
import { clientFunctionList, keptOwnWeddings, type KeptOwnWedding } from "@ampm/core";

import { namedNow, readAhead, type Pull } from "./pull";

async function pullOne(pull: Pull, { wedding }: KeptOwnWedding): Promise<void> {
  const { id } = wedding;
  await pull.keeper.keepOnlyParts(id, keptOwnUnder(id, pull.me));
  for (const part of keptOwnPartsFor(pull.me)) {
    const data = await readAhead(pull, keptOwnPath(id, part));
    if (part !== "/functions") continue;
    const functions = clientFunctionList.safeParse(data).data?.items ?? [];
    for (const fn of functions) await readAhead(pull, ownFunctionPath(id, fn.id));
  }
}

/**
 * Asks AMPM for what a family's phone keeps of their own wedding (D-417): which, then the wedding, its functions with
 * what happens at each, the list of their files and how many come.
 *
 *   await pullOwnWeddings({ api, keeper, me, signal, now: new Date() });
 */
export async function pullOwnWeddings(pull: Pull): Promise<void> {
  const named = await namedNow(pull, KEPT_OWN_WEDDINGS_PATH, keptOwnWeddings);
  const { weddings: own, ...rest } = named;
  await pull.keeper.learn(pull.me.principal.userId, { ...rest, weddings: [], own });
  for (const kept of own) await pullOne(pull, kept);
}
