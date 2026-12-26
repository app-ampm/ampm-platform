import { isFeatureOn, staffAccessFor, staffPolicyPrincipal, useMe } from "@ampm/api-client";
import { WEDDINGS_FEATURE, type MeResponse } from "@ampm/core";
import {
  canExportReport,
  canRunReport,
  canTakeBooks,
  reportSwitch,
  WEDDING_REPORTS,
  type PolicyPrincipal,
  type WeddingReport,
} from "@ampm/policy";

const RUN_FUNNEL = "reports.lead_source_conversion_funnel.read";

export interface ReportPermissions {
  /** Known to be switched off with the weddings, so nobody has any; false until `/me` answers. */
  readonly isOff: boolean;
  /** The reports the person may open, in reading order; undefined until `/me` answers. */
  readonly runs: readonly WeddingReport[] | undefined;
  /** Those they may keep as a file. */
  readonly keeps: readonly WeddingReport[];
  /** Whether where leads come from is theirs to read too (AC-01.7). */
  readonly runsFunnel: boolean;
  /** Whether they may take AMPM's books to its accountant (D-343). */
  readonly takesBooks: boolean;
}

/** The reports there are today: not one whose own switch is off, as the guests' may be (D-353). */
const reportsThereAre = (me: MeResponse): readonly WeddingReport[] =>
  WEDDING_REPORTS.filter((report) => {
    const feature = reportSwitch(report);
    return feature === undefined || isFeatureOn(me, feature);
  });

const NOTHING = { keeps: [], runsFunnel: false, takesBooks: false } as const;

/**
 * Which reports the person has (permission-matrix §5.16, D-342). The server decides, and narrows each to the weddings
 * they reach.
 *
 *   const { runs, keeps } = useReportPermissions();
 */
export function useReportPermissions(): ReportPermissions {
  const me = useMe().data;
  if (!me) return { isOff: false, runs: undefined, ...NOTHING };
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE);
  const principal: PolicyPrincipal | null = isOn ? staffPolicyPrincipal(me) : null;
  if (!principal) return { isOff: !isOn, runs: [], ...NOTHING };
  const thereAre = reportsThereAre(me);
  return {
    isOff: false,
    runs: thereAre.filter((report) => canRunReport(principal, report)),
    keeps: thereAre.filter((report) => canExportReport(principal, report)),
    runsFunnel: staffAccessFor(me).holds(RUN_FUNNEL),
    takesBooks: canTakeBooks(principal),
  };
}
