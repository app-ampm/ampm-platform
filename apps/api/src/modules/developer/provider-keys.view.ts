import {
  endOfKey,
  providerKeyFields,
  SECRET_KEY_FIELDS,
  type ProviderKeySet,
  type ProviderKeySetView,
} from "@ampm/core";
import { z } from "zod";

import type { KeyValues } from "../../common/provider-keys/provider-key-settings.js";
import type { HeldKeys } from "../../common/provider-keys/provider-keys.store.js";

const shownParts = z.record(z.string(), z.string().nullable());

/**
 * What may be shown of a set: a secret by its end, the rest whole. It is stored beside the sealed values, so that a set
 * that can't be opened any more still says what it was.
 */
export function shownOf(set: ProviderKeySet, values: KeyValues): Record<string, string | null> {
  const secrets = SECRET_KEY_FIELDS[set];
  return Object.fromEntries(
    providerKeyFields(set).map((name) => {
      const value = values[name] ?? null;
      return [name, value !== null && secrets.includes(name) ? endOfKey(value) : value];
    }),
  );
}

/** One set for the page. No value of a secret is ever in it. */
export function toKeySetView(set: ProviderKeySet, held: HeldKeys): ProviderKeySetView {
  const { row, values, source } = held;
  const stored = row ? shownParts.safeParse(row.shownJson) : null;
  const shown = stored?.success ? stored.data : shownOf(set, values ?? {});
  return {
    set,
    source,
    isReadable: source !== "portal" || values !== null,
    parts: providerKeyFields(set).map((name) => ({
      name,
      isSecret: SECRET_KEY_FIELDS[set].includes(name),
      shown: shown[name] ?? null,
    })),
    savedAt: row?.updatedAt.toISOString() ?? null,
    savedBy: row?.editor.name ?? null,
  };
}
