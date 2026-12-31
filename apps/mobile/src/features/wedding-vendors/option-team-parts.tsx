import { useVendorOptionContact, useVendorOptionNotes } from "@ampm/api-client";
import type { VendorOptionItem } from "@ampm/core";
import { InternalPanel, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { VendorContactFacts } from "@/features/vendors/vendor-contact-facts";
import { VendorNotesFacts } from "@/features/vendors/vendor-notes-facts";
import { PartGate } from "@/components/part-gate";

import { ShareContact } from "./share-contact";
import type { VendorOptionRights } from "./use-vendor-option-permissions";

interface OptionPartProps {
  readonly projectId: string;
  readonly option: VendorOptionItem;
}

/** Who to ring about this wedding, and whether its family sees it too. */
function OptionContact({
  projectId,
  option,
  canShare,
}: OptionPartProps & { readonly canShare: boolean }) {
  const contact = useVendorOptionContact(projectId, option.id);
  return (
    <PartGate title="Contact" query={contact} testID="option-contact">
      {(it) => (
        <Panel title="Contact" testID="option-contact">
          <VendorContactFacts contact={it} name={option.vendor.name} isNarrow />
          <ShareContact {...{ projectId, option, canShare }} contact={it} />
        </Panel>
      )}
    </PartGate>
  );
}

/** What the team thinks of the vendor, whatever the wedding. */
function OptionOpinion({ projectId, option }: OptionPartProps) {
  const notes = useVendorOptionNotes(projectId, option.id);
  return (
    <PartGate title="What we think of them" query={notes} testID="option-opinion">
      {(it) => (
        <InternalPanel
          label="What we think of them. Only the team sees this"
          testID="option-opinion"
        >
          <VendorNotesFacts notes={it} />
        </InternalPanel>
      )}
    </PartGate>
  );
}

export interface OptionTeamPartsProps extends OptionPartProps {
  readonly rights: Pick<VendorOptionRights, "canRing" | "canShareContact" | "canReadOpinion">;
}

/**
 * What the family never reads of a vendor unless AMPM shows it: who to ring, the team's note for this wedding, and what the team thinks
 * of it. What few people read is not even asked for otherwise.
 */
export function OptionTeamParts({ projectId, option, rights }: OptionTeamPartsProps) {
  return (
    <>
      {rights.canRing ? (
        <OptionContact {...{ projectId, option }} canShare={rights.canShareContact} />
      ) : null}
      <InternalPanel
        label="Notes for this wedding. Only the team sees this"
        testID="option-team-notes"
      >
        <Text className="text-md">{option.internalNotes ?? "Nothing written yet."}</Text>
      </InternalPanel>
      {rights.canReadOpinion ? <OptionOpinion projectId={projectId} option={option} /> : null}
    </>
  );
}
