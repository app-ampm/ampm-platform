import { View } from "react-native";

import { documentTypeLabel, type HotelDocumentView } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { DocumentVersions } from "./document-versions";
import { documentMeta, isMenuType } from "./hotel-documents.format";
import { OpenDocumentButton } from "./open-document-button";
import type { DocumentPermissions } from "./use-document-permissions";

export interface DocumentRowProps {
  readonly hotelId: string;
  readonly document: HotelDocumentView;
  readonly permissions: DocumentPermissions;
  readonly onReplace: (document: HotelDocumentView) => void;
  readonly onDelete: (document: HotelDocumentView) => void;
  readonly onStartCard: (document: HotelDocumentView) => void;
}

/**
 * The document's actions: Open (or Download) for everyone who reads the files, Replace with the create and
 * update grants, on a menu "Start its rates" with the rate-card create grant, and Delete (every version
 * goes, after a confirm) only for a role that may. Each names the document for a screen reader.
 */
function DocumentActions(props: DocumentRowProps) {
  const { hotelId, document, permissions, onReplace, onDelete, onStartCard } = props;
  const { id, title } = document;
  const canStart = permissions.canStartFbCard && isMenuType(document.documentType);
  return (
    <Row align="center" wrap className="gap-x-5">
      <OpenDocumentButton
        hotelId={hotelId}
        versionId={id}
        mimeType={document.mimeType}
        name={title}
        variant="link"
        testID={`document-${id}-open`}
      />
      {canStart ? (
        <Button
          variant="link"
          size="sm"
          accessibilityLabel={`Start the rates from ${title}`}
          onPress={() => onStartCard(document)}
          testID={`document-${id}-start-card`}
        >
          Start its rates
        </Button>
      ) : null}
      {permissions.canReplace ? (
        <Button
          variant="link"
          size="sm"
          accessibilityLabel={`Replace ${title}`}
          onPress={() => onReplace(document)}
          testID={`document-${id}-replace`}
        >
          Replace
        </Button>
      ) : null}
      {permissions.canDelete ? (
        <Button
          variant="link"
          size="sm"
          accessibilityLabel={`Delete ${title}`}
          onPress={() => onDelete(document)}
          testID={`document-${id}-delete`}
        >
          Delete
        </Button>
      ) : null}
    </Row>
  );
}

/**
 * One file of a hotel (Admin-Files), a ruled row on the page: what kind it is, its title, its latest version's number,
 * format, size and day, its actions, and its earlier versions behind a toggle.
 *
 *   <DocumentRow hotelId={id} document={document} permissions={permissions} onReplace={replace} … />
 */
export function DocumentRow(props: DocumentRowProps) {
  const { hotelId, document } = props;
  return (
    <View
      className="gap-1 border-t border-subtle py-4 md:flex-row md:gap-5"
      testID={`document-${document.id}`}
    >
      <Text tone="muted" className="text-sm md:w-32 md:shrink-0 md:pt-0.5">
        {documentTypeLabel(document.documentType)}
      </Text>
      <View className="min-w-0 gap-1 md:flex-1">
        <Text weight="semibold" tone="primary">
          {document.title}
        </Text>
        <Text className="text-sm">{documentMeta(document)}</Text>
        <DocumentActions {...props} />
        <DocumentVersions hotelId={hotelId} document={document} />
      </View>
    </View>
  );
}
