import type { AccountDetailView } from "@ampm/core";
import { Button, Link } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { accountDay } from "./accounts.format";

const NOT_GIVEN = "Not given";

/** One of the couple as a row: their name, and their father's under it once given. */
function partner(key: string, label: string, name: string | null, fatherName: string | null) {
  return {
    key,
    label,
    value: name ?? NOT_GIVEN,
    detail: fatherName ? `Father, ${fatherName}` : undefined,
  };
}

export interface AccountFactsProps {
  readonly account: AccountDetailView;
  /** Whether the reader may open leads (`crm.leads.read`): the link back to where the client came from. */
  readonly canOpenLead: boolean;
  /** Opens the client's details to change them; undefined for a reader who may not. */
  readonly onEdit?: (() => void) | undefined;
}

/**
 * The couple with their fathers' names, the places they like, when the account last changed and the lead
 * it came from. Whoever may change them does it from here; what is not given yet says so.
 *
 *   <AccountFacts account={account} canOpenLead onEdit={editDetails} />
 */
export function AccountFacts({ account, canOpenLead, onEdit }: AccountFactsProps) {
  return (
    <Panel
      title="The couple"
      trailing={
        onEdit ? (
          <Button
            variant="link"
            size="sm"
            onPress={onEdit}
            accessibilityLabel="Edit details"
            testID="account-edit-details"
          >
            Edit
          </Button>
        ) : undefined
      }
      testID="account-facts"
    >
      <FactRows
        items={[
          partner("bride", "Bride", account.brideName, account.brideFatherName),
          partner("groom", "Groom", account.groomName, account.groomFatherName),
          { key: "places", label: "Where", value: account.preferredLocations ?? NOT_GIVEN },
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
