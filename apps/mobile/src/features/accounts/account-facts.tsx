import type { AccountDetailView } from "@ampm/core";
import { Link } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { accountDay } from "./accounts.format";

/** One of the couple as a row: their name, and their father's under it once given. */
function partner(key: string, label: string, name: string | null, fatherName: string | null) {
  return {
    key,
    label,
    value: name,
    detail: fatherName ? `Father, ${fatherName}` : undefined,
  };
}

export interface AccountFactsProps {
  readonly account: AccountDetailView;
  /** Whether the reader may open leads (`crm.leads.read`): the link back to where the client came from. */
  readonly canOpenLead: boolean;
}

/**
 * The couple with their fathers' names, the places they like, when the account last changed and the lead
 * it came from. Staff fill them in under Edit details; what is not given yet says so.
 *
 *   <AccountFacts account={account} canOpenLead />
 */
export function AccountFacts({ account, canOpenLead }: AccountFactsProps) {
  return (
    <Panel title="The couple" testID="account-facts">
      <FactRows
        items={[
          partner("bride", "Bride", account.brideName, account.brideFatherName),
          partner("groom", "Groom", account.groomName, account.groomFatherName),
          { key: "places", label: "Where", value: account.preferredLocations },
          { key: "changed", label: "Last change", value: accountDay(account.updatedAt) },
        ]}
      />
      {account.leadId && canOpenLead ? (
        <Link href={`/leads/${account.leadId}`} variant="standalone" testID="account-lead-link">
          Open the lead they came from
        </Link>
      ) : null}
    </Panel>
  );
}
