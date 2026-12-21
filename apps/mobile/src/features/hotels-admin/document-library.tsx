import { useState } from "react";
import { View } from "react-native";

import type { HotelDocumentType, HotelDocumentView } from "@ampm/core";
import { Callout, Card, FilterChip, Row, Stack } from "@ampm/ui";

import { DocumentRow, type DocumentRowProps } from "./document-row";
import { documentGroups, type DocumentGroup } from "./hotel-documents.format";

interface TypeChipsProps {
  readonly groups: readonly DocumentGroup[];
  readonly chosen: HotelDocumentType | null;
  readonly onChoose: (type: HotelDocumentType | null) => void;
}

/** Everything, then a chip for each kind of file the hotel has, with how many. */
function TypeChips({ groups, chosen, onChoose }: TypeChipsProps) {
  const total = groups.reduce((count, { documents }) => count + documents.length, 0);
  return (
    <Row gap={2} wrap testID="documents-filter">
      <FilterChip
        kind="view"
        label="Everything"
        count={total}
        selected={chosen === null}
        onPress={() => onChoose(null)}
        testID="documents-filter-all"
      />
      {groups.map(({ type, heading, documents }) => (
        <FilterChip
          key={type}
          kind="view"
          label={heading}
          count={documents.length}
          selected={chosen === type}
          onPress={() => onChoose(type)}
          testID={`documents-filter-${type}`}
        />
      ))}
    </Row>
  );
}

export interface DocumentLibraryProps extends Omit<DocumentRowProps, "document"> {
  readonly documents: readonly HotelDocumentView[];
}

/**
 * A hotel's files on one paper card (Admin-Files), in the library's order (fact sheets, food menus,
 * beverage menus, floor plans, the rest), newest first in each; chips over it keep one kind. Under them,
 * who can open one and for how long.
 *
 *   <DocumentLibrary hotelId={id} documents={documents} permissions={permissions} … />
 */
export function DocumentLibrary({ documents, ...rowProps }: DocumentLibraryProps) {
  const [chosen, setChosen] = useState<HotelDocumentType | null>(null);
  const groups = documentGroups(documents);
  // The last file of a kind may go while its chip is on: everything shows again.
  const open = groups.some(({ type }) => type === chosen) ? chosen : null;
  const shown = groups.filter(({ type }) => open === null || type === open);
  return (
    <Stack gap={4.5} testID="documents-groups">
      {groups.length > 1 ? <TypeChips groups={groups} chosen={open} onChoose={setChosen} /> : null}
      <Card tone="paper" className="gap-3 rounded-xl p-4.5 pt-1 md:rounded-3xl md:px-7 md:pb-5">
        {/* The first row has no line above it: the card's edge is enough. */}
        <View className="overflow-hidden">
          <View className="-mt-px">
            {shown.map(({ type, documents: files }) => (
              <View key={type} testID={`documents-${type}`}>
                {files.map((document) => (
                  <DocumentRow key={document.id} document={document} {...rowProps} />
                ))}
              </View>
            ))}
          </View>
        </View>
        <Callout
          kind="info"
          title="Only the team can open these. A link works for 15 minutes."
          testID="documents-internal"
        />
      </Card>
    </Stack>
  );
}
