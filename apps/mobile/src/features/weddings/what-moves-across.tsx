import type { ReactNode } from "react";
import { View } from "react-native";

import { capitalised, countWord } from "@ampm/core";
import { Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { recordGroups, type RecordGroup } from "./client-records";
import type { WeddingForm } from "./use-wedding-form";

const COUNTED: Readonly<Record<RecordGroup["key"], readonly [one: string, many: string]>> = {
  enquiryIds: ["hotel request, with everything said", "hotel requests, with everything said"],
  savedHotelIds: ["saved hotel", "saved hotels"],
  serviceAgreementIds: ["agreement", "agreements"],
};

/** "Three saved hotels", a line for each kind of what is still ticked. */
function movesOf({ setup, fields }: WeddingForm): readonly string[] {
  const { leftOut, agreementId } = fields.draft;
  if (!fields.draft.client || !setup.data) return [];
  return recordGroups(setup.data).flatMap(({ key, records }) => {
    const taken = records.filter(({ id }) => id === agreementId || !leftOut.includes(id)).length;
    if (taken === 0) return [];
    const [one, many] = COUNTED[key];
    return `${capitalised(countWord(taken))} ${taken === 1 ? one : many}`;
  });
}

function Moves({ moves }: { readonly moves: readonly string[] }) {
  return (
    <View role="list" className="border-b border-subtle">
      {moves.map((what, index) => (
        <View
          key={what}
          role="listitem"
          className="min-h-14 flex-row items-center gap-4 border-t border-subtle py-3"
        >
          <Text variant="stat" accessibilityRole="none" aria-hidden className="w-5 text-2xl">
            {index + 1}
          </Text>
          <Text weight="semibold" className="min-w-0 flex-1 text-md">
            {what}
          </Text>
        </View>
      ))}
    </View>
  );
}

export interface WhatMovesAcrossProps {
  readonly form: WeddingForm;
  /** The button that starts the wedding, at a desk. */
  readonly children?: ReactNode;
}

/**
 * The ivory card beside a new wedding's form (AWedNew): what of the client's comes along, and who hears of it once it is
 * started.
 *
 *   <WhatMovesAcross form={form}><Button variant="ink">Start the wedding</Button></WhatMovesAcross>
 */
export function WhatMovesAcross({ form, children }: WhatMovesAcrossProps) {
  const moves = movesOf(form);
  const nothing = form.fields.draft.client
    ? "Nothing of theirs is waiting to come along."
    : "Choose the client, and what they already have with us shows here.";
  return (
    <Panel title="What moves across" tone="ivory" testID="wedding-next">
      {moves.length > 0 ? <Moves moves={moves} /> : <Text className="text-md">{nothing}</Text>}
      {children}
      <Text className="text-sm">
        Whoever runs it is told, and it joins their weddings. The couple see nothing until you
        invite them.
      </Text>
    </Panel>
  );
}
