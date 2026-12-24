import { useState } from "react";

import {
  isFeatureOn,
  useCreateFunctionType,
  useFunctionTypes,
  useMe,
  useUpdateFunctionType,
} from "@ampm/api-client";
import { WEDDINGS_FEATURE, type FunctionTypeView } from "@ampm/core";
import { Button, ErrorState, Row, Skeleton, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { ChoiceSheet, type ChoiceTarget } from "./choice-sheet";
import { ListChip } from "./list-chip";
import { RETIRED_NOTE } from "./reference-data.format";

interface KindsProps {
  readonly kinds: readonly FunctionTypeView[];
  readonly canEdit: boolean;
}

type Target = ChoiceTarget<FunctionTypeView>;

/** The kinds as pills, in the order the function form offers them. */
function KindChips({ kinds, canEdit, onOpen }: KindsProps & { onOpen: (target: Target) => void }) {
  return (
    <Row gap={2} wrap className="pt-1">
      {kinds.map((kind) => (
        <ListChip
          key={kind.id}
          label={kind.name}
          isRetired={!kind.isActive}
          onPress={canEdit ? () => onOpen(kind) : undefined}
          accessibilityLabel={kind.isActive ? kind.name : `${kind.name}, no longer offered`}
          testID={`function-type-${kind.key}`}
        />
      ))}
      {canEdit ? (
        <Button
          variant="secondary"
          size="sm"
          icon="plus"
          onPress={() => onOpen("new")}
          testID="function-type-add"
        >
          Add
        </Button>
      ) : null}
    </Row>
  );
}

/** The pills, with the sheet one of them opens. */
function Kinds({ kinds, canEdit }: KindsProps) {
  const [target, setTarget] = useState<Target | null>(null);
  return (
    <>
      <KindChips kinds={kinds} canEdit={canEdit} onOpen={setTarget} />
      {kinds.some(({ isActive }) => !isActive) ? (
        <Text tone="muted" className="text-md">
          {RETIRED_NOTE}
        </Text>
      ) : null}
      <ChoiceSheet
        target={target}
        onClose={() => setTarget(null)}
        create={useCreateFunctionType()}
        update={useUpdateFunctionType()}
        newTitle="A kind of function"
        nameHelp={
          target === "new" ? "e.g. Cocktail evening" : "Each function has a name of its own"
        }
        offHelp="Turned off, nobody can add one to a wedding. Those already planned stay."
        testID="function-type"
      />
    </>
  );
}

/**
 * The kinds of function a wedding may have (Admin-Lists, TW-93, D-313): what the team picks from as it plans one. Not
 * there while weddings are switched off, since nothing else uses them.
 *
 *   <FunctionTypesPanel canEdit={canEdit} />
 */
export function FunctionTypesPanel({ canEdit }: Pick<KindsProps, "canEdit">) {
  const isOn = isFeatureOn(useMe().data, WEDDINGS_FEATURE);
  const kinds = useFunctionTypes({ enabled: isOn });
  if (!isOn) return null;
  return (
    <Panel title="Kinds of function" testID="function-types-panel">
      <Text tone="muted">What a wedding’s days are made of. The team picks one for each</Text>
      {kinds.data ? <Kinds kinds={kinds.data.items} canEdit={canEdit} /> : null}
      {kinds.isPending ? <Skeleton className="h-11 w-full rounded-lg" /> : null}
      {kinds.isError && !kinds.data ? (
        <ErrorState title="We couldn’t open this list" onRetry={() => void kinds.refetch()} />
      ) : null}
    </Panel>
  );
}
