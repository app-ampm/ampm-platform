import { Icon } from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";

import {
  documentOwnerLabel,
  documentSummary,
  documentTypeLabel,
  fileFacts,
  openLinksLabel,
  visibilityLabel,
} from "./documents-admin.format";
import type { DocumentsTableProps } from "./documents-table";

/**
 * Every file, on a phone in the team's new look: its name, what it is, and what it belongs to with who can open it.
 * A row opens the file's links.
 *
 *   <DocumentsPhoneList documents={documents.items} onOpen={setSelected} />
 */
export function DocumentsPhoneList({ documents, onOpen }: DocumentsTableProps) {
  return (
    <RowList>
      {documents.map((document, index) => {
        const { ownerType, visibility, activeLinks } = document;
        const links = activeLinks > 0 ? [`links: ${openLinksLabel(activeLinks)}`] : [];
        return (
          <PhoneRow
            key={document.id}
            title={document.title}
            detail={`${documentTypeLabel(document.documentType)}. ${fileFacts(document)}`}
            standing={[
              documentOwnerLabel(ownerType),
              `open to: ${visibilityLabel(visibility).toLowerCase()}`,
              ...links,
            ].join(", ")}
            trailing={<Icon name="chevron-right" size="sm" tone="muted" />}
            press={{ onPress: () => onOpen(document) }}
            label={documentSummary(document)}
            isFirst={index === 0}
            testID={`document-row-${document.id}`}
          />
        );
      })}
    </RowList>
  );
}
