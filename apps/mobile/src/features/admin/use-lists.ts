import {
  isFeatureOn,
  useChecklistTemplate,
  useFunctionTypes,
  useMe,
  useVendorCategories,
} from "@ampm/api-client";
import { WEDDINGS_FEATURE, WEDDING_DAY_FEATURE, type ReferenceDataView } from "@ampm/core";

import { useVendorPermissions } from "@/features/vendors/use-vendor-permissions";

import { useSavedTemplate } from "./questionnaire-panel";
import { firstNames } from "./reference-data.format";

export type ListKey = "sources" | "services" | "functions" | "checks" | "questions";

/** One list as its row names it. */
export interface ListLine {
  readonly title: string;
  /** Its first few choices. */
  readonly line: string;
  /** How many there are; undefined until they are read. */
  readonly count: number | undefined;
}

interface ListRow extends ListLine {
  readonly key: ListKey;
}

const line = (
  title: string,
  names: readonly string[] | undefined,
  otherwise: string,
): ListLine => ({
  title,
  line: names && names.length > 0 ? firstNames(names) : otherwise,
  count: names?.length,
});

/** The lists that go with the weddings and the wedding day; none of them while those are switched off. */
function useWeddingLists(): readonly ListRow[] {
  const me = useMe().data;
  const hasFunctions = isFeatureOn(me, WEDDINGS_FEATURE);
  const hasChecks = isFeatureOn(me, WEDDING_DAY_FEATURE);
  const kinds = useFunctionTypes({ enabled: hasFunctions }).data?.items;
  const checks = useChecklistTemplate({ enabled: hasChecks }).data?.items;
  const functions = line(
    "Kinds of function",
    kinds?.map(({ name }) => name),
    "What a wedding’s days are made of",
  );
  const before = line(
    "Checks before a function",
    checks?.map(({ title }) => title),
    "What has to be right before it goes live",
  );
  return [
    ...(hasFunctions ? [{ key: "functions", ...functions } as const] : []),
    ...(hasChecks ? [{ key: "checks", ...before } as const] : []),
  ];
}

/** What vendors do is kept with the vendors, by whoever keeps them; its row leads there. */
function useVendorList(): ListLine | null {
  const { isOff, canEditCategories } = useVendorPermissions();
  const isThere = !isOff && canEditCategories;
  const kinds = useVendorCategories({ enabled: isThere }).data?.items;
  return isThere
    ? line(
        "What vendors do",
        kinds?.map(({ name }) => name),
        "Kept with the vendors",
      )
    : null;
}

/** Every list the reader may see, as its row names it. */
export function useLists(data: ReferenceDataView): {
  readonly rows: readonly ListRow[];
  readonly vendors: ListLine | null;
} {
  const { template } = useSavedTemplate();
  const weddings = useWeddingLists();
  const vendors = useVendorList();
  const questions = template?.questions.length;
  const names = (items: readonly { readonly name: string }[]) => items.map(({ name }) => name);
  return {
    rows: [
      { key: "sources", ...line("How leads find us", names(data.leadSources), "None yet") },
      { key: "services", ...line("What we do for clients", names(data.serviceTypes), "None yet") },
      ...weddings,
      {
        key: "questions",
        title: "What we ask a new lead",
        line: "In the first conversation, in this order",
        count: questions,
      },
    ],
    vendors,
  };
}
