import { Section, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { RecordChecklist, recordGroups } from "./client-records";
import type { WeddingForm } from "./use-wedding-form";

const TITLE = "What comes with it";

/**
 * What the client already has with AMPM and the new wedding takes with it (AC-06.2): their hotel
 * enquiries, saved hotels and agreements, all of them unless one is unticked.
 *
 *   <ComesWithIt form={form} />
 */
export function ComesWithIt({ form }: { readonly form: WeddingForm }) {
  const { setup, fields } = form;
  if (!fields.draft.client) return null;
  if (setup.isError) {
    return <SectionError title={TITLE} error={setup.error} onRetry={() => void setup.refetch()} />;
  }
  const groups = setup.data ? recordGroups(setup.data) : null;
  const { draft, patch } = fields;
  const take = (id: string, isTaken: boolean): void =>
    patch({
      leftOut: isTaken ? draft.leftOut.filter((left) => left !== id) : [...draft.leftOut, id],
    });
  return (
    <Section title={TITLE} className="border-t border-subtle pt-9" testID="wedding-takes">
      {groups === null ? <Skeleton className="h-24 w-full" /> : null}
      {groups?.length === 0 ? (
        <Text tone="muted">They have nothing with us yet that isn’t on a wedding.</Text>
      ) : null}
      <Stack gap={4}>
        {groups?.map((group) => (
          <RecordChecklist
            key={group.key}
            group={group}
            isTaken={(id) => !draft.leftOut.includes(id)}
            onTake={take}
            // The wedding's own agreement always comes, ticked or not.
            alwaysId={draft.agreementId}
          />
        ))}
      </Stack>
      {fields.errors.link ? (
        <Text tone="danger" accessibilityLiveRegion="polite">
          {fields.errors.link}
        </Text>
      ) : null}
    </Section>
  );
}
