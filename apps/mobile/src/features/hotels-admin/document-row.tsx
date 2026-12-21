import { View } from "react-native";

import type { HotelDocumentType, HotelDocumentView } from "@ampm/core";
import { Button, Icon, Row, Text, type IconName } from "@ampm/ui";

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

const TYPE_ICON: Record<HotelDocumentType, IconName> = {
  fact_sheet: "file",
  menu: "utensils",
  beverage_menu: "utensils",
  floor_plan: "map",
  other: "paperclip",
};

/** The document's kind as a small drawing at the row's start. */
function TypeIcon({ type }: { readonly type: HotelDocumentType }) {
  return (
    <View className="h-11 w-11 shrink-0 items-center justify-center rounded bg-surface-inset">
      <Icon name={TYPE_ICON[type]} />
    </View>
  );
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
    <Row gap={1.5} wrap>
      <OpenDocumentButton
        hotelId={hotelId}
        versionId={id}
        mimeType={document.mimeType}
        name={title}
        testID={`document-${id}-open`}
      />
      {canStart ? (
        <Button
          variant="ghost"
          size="sm"
          icon="receipt"
          accessibilityLabel={`Start the rates from ${title}`}
          onPress={() => onStartCard(document)}
          testID={`document-${id}-start-card`}
        >
          Start its rates
        </Button>
      ) : null}
      {permissions.canReplace ? (
        <Button
          variant="ghost"
          size="sm"
          icon="upload"
          accessibilityLabel={`Replace ${title}`}
          onPress={() => onReplace(document)}
          testID={`document-${id}-replace`}
        >
          Replace
        </Button>
      ) : null}
      {permissions.canDelete ? (
        <Button
          variant="ghost"
          size="sm"
          icon="trash"
          accessibilityLabel={`Delete ${title}`}
          onPress={() => onDelete(document)}
          testID={`document-${id}-delete`}
        />
      ) : null}
    </Row>
  );
}

/**
 * One file of a hotel (Admin-Files): what kind it is, its title, its latest version's number, format, size
 * and day, its actions, and its earlier versions behind a toggle.
 *
 *   <DocumentRow hotelId={id} document={document} permissions={permissions} onReplace={replace} … />
 */
export function DocumentRow(props: DocumentRowProps) {
  const { hotelId, document } = props;
  return (
    <Row
      gap={3.5}
      align="start"
      className="border-t border-subtle py-3.5"
      testID={`document-${document.id}`}
    >
      <TypeIcon type={document.documentType} />
      <View className="min-w-0 flex-1 gap-2">
        <View className="gap-2 md:flex-row md:flex-wrap md:items-start md:gap-4">
          <View className="min-w-0 md:min-w-56 md:flex-1">
            <Text weight="extrabold" className="text-lg">
              {document.title}
            </Text>
            <Text tone="muted" className="text-md">
              {documentMeta(document)}
            </Text>
          </View>
          <DocumentActions {...props} />
        </View>
        <DocumentVersions hotelId={hotelId} document={document} />
      </View>
    </Row>
  );
}
