import { useState } from "react";

import { useStaffAccess, type CursorListResult } from "@ampm/api-client";
import type { LeadView } from "@ampm/core";
import { Button, Row, ScreenHeader, Stack } from "@ampm/ui";

import { SearchField } from "@/components/search-field";
import { useIsListed } from "@/navigation/team-look";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { leadToStartWith, pipelineSummary } from "./lead-signals";
import { isOpenLead } from "./sales.format";

/** Creating a lead (`crm.leads.create`), which only Sales and the Super Admin hold. */
export const LEAD_CREATE = "crm.leads.create";

/** "24 open leads", with a "+" while more pages wait beyond the loaded ones. */
export function openLeadsTitle(leads: CursorListResult<LeadView>, isWide: boolean): string {
  if (leads.isPending || leads.isError) return "Leads";
  const count = leads.items.filter((lead) => isOpenLead(lead.status)).length;
  const noun = count === 1 && !leads.hasMore ? "lead" : "leads";
  return `${count}${leads.hasMore ? "+" : ""} ${isWide ? "open " : ""}${noun}`;
}

export interface LeadsHeaderProps {
  readonly leads: CursorListResult<LeadView>;
  readonly onSearch: (words: string) => void;
  readonly onNewLead: () => void;
  /** Whether the board shows, with the lead to start with on ivory under it: New lead is then not gold. */
  readonly isBoard: boolean;
}

/** The client accounts, where the menu does not list them: on a phone and beside a folded rail. */
function ClientAccountsButton() {
  const link = usePageLink();
  return (
    <Button
      variant="night"
      size="sm"
      icon="briefcase"
      accessibilityLabel="Client accounts"
      {...link("/leads/accounts")}
      testID="leads-clients-link"
    />
  );
}

/** New lead as a round button, for the roles that create leads. */
function PhoneNewLead({ onPress }: { readonly onPress: () => void }) {
  if (!useStaffAccess().holds(LEAD_CREATE)) return null;
  return (
    <Button
      variant="night"
      size="sm"
      icon="plus"
      accessibilityLabel="New lead"
      onPress={onPress}
      testID="leads-new-lead"
    />
  );
}

/** A phone's header (Team-Leads): the count beside round buttons, and the search once asked for. */
function PhoneHeader({ leads, onSearch, onNewLead }: LeadsHeaderProps) {
  const [isSearching, setSearching] = useState(false);
  const isListed = useIsListed(false);
  const toggleSearch = (): void => {
    if (isSearching) onSearch("");
    setSearching(!isSearching);
  };
  return (
    <Stack gap={3}>
      <ScreenHeader
        title={openLeadsTitle(leads, false)}
        trailing={
          <Row gap={2.5}>
            {isListed ? null : <ClientAccountsButton />}
            <Button
              variant="night"
              size="sm"
              icon={isSearching ? "x" : "search"}
              accessibilityLabel={isSearching ? "Close the search" : "Search leads"}
              onPress={toggleSearch}
              testID="leads-search-toggle"
            />
            <PhoneNewLead onPress={onNewLead} />
          </Row>
        }
      />
      {isSearching ? (
        <SearchField label="Search leads" onSearch={onSearch} autoFocus testID="leads-search" />
      ) : null}
    </Stack>
  );
}

/**
 * The leads' header (Admin-Leads, Team-Leads): how many are open and who needs a call, the search and
 * New lead (for the roles that create leads). A phone keeps the count and round buttons.
 *
 *   <LeadsHeader leads={leads} onSearch={setWords} onNewLead={openSheet} isBoard />
 */
export function LeadsHeader(props: LeadsHeaderProps) {
  const { leads, onSearch, onNewLead, isBoard } = props;
  const { isWide, isRailExpanded } = useWindowClass();
  const isListed = useIsListed(isRailExpanded);
  const canCreate = useStaffAccess().holds(LEAD_CREATE);
  const hasFocus = isBoard && leadToStartWith(leads.items, Date.now()) !== null;
  if (!isWide) return <PhoneHeader {...props} />;
  return (
    <ScreenHeader
      title={openLeadsTitle(leads, true)}
      subtitle={leads.isPending ? undefined : pipelineSummary(leads.items, Date.now())}
      actions={
        <>
          <SearchField
            label="Search leads"
            onSearch={onSearch}
            className="w-56 xl:w-72"
            testID="leads-search"
          />
          {isListed ? null : <ClientAccountsButton />}
          {canCreate ? (
            <Button
              variant={hasFocus ? "secondary" : "primary"}
              onPress={onNewLead}
              testID="leads-new-lead"
            >
              New lead
            </Button>
          ) : null}
        </>
      }
    />
  );
}
