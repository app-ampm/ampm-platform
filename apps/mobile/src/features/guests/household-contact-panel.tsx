import type { Household } from "@ampm/core";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { guestName, LANGUAGE_WORDS, mainContact, peopleWords, SOURCE_WORDS } from "./guests.format";

export interface HouseholdContactPanelProps {
  readonly household: Household;
}

/** What there is to know about reaching a household: the numbers, the language, and what it said yes to. */
function contactFacts(household: Household, main: Household["guests"][number]) {
  const { language, takesWhatsapp, invitedBy, maxAdditionalGuests, source, tier } = household;
  const whatsapp = main.whatsappNumber === main.phone ? null : main.whatsappNumber;
  return [
    { key: "name", label: "Write to", value: guestName(main) },
    { key: "phone", label: "Mobile", value: main.phone, isCopied: true },
    ...(whatsapp ? [{ key: "whatsapp", label: "WhatsApp", value: whatsapp, isCopied: true }] : []),
    { key: "email", label: "Email", value: main.email, isCopied: true },
    { key: "language", label: "Language", value: LANGUAGE_WORDS[language] },
    {
      key: "takes-whatsapp",
      label: "On WhatsApp",
      value: takesWhatsapp ? "They said yes" : "Not asked, or no",
    },
    { key: "tier", label: "Group", value: tier },
    { key: "invitedBy", label: "Invited by", value: invitedBy?.name ?? null },
    {
      key: "allowance",
      label: "May add",
      value: maxAdditionalGuests === 0 ? "Nobody" : peopleWords(maxAdditionalGuests),
    },
    { key: "source", label: "Came from", value: SOURCE_WORDS[source] },
  ];
}

/**
 * Whom AMPM writes to for a household and how (AHouseTeam's "Reach them"), and how it came onto the list. The buttons that
 * do it are in the page's header.
 *
 *   <HouseholdContactPanel household={household} />
 */
export function HouseholdContactPanel({ household }: HouseholdContactPanelProps) {
  const main = mainContact(household);
  if (!main) return null;
  return (
    <Panel title="Reach them" testID="household-contact">
      <FactRows isNarrow items={contactFacts(household, main)} />
    </Panel>
  );
}
