import { useState } from "react";

import {
  isFeatureOn,
  useCreateFunctionType,
  useFunctionTypes,
  useMe,
  useUpdateFunctionType,
} from "@ampm/api-client";
import { WEDDINGS_FEATURE, type FunctionTypeView } from "@ampm/core";
import { Button, ErrorState, Skeleton, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { ChoiceSheet, type ChoiceTarget } from "./choice-sheet";
import { ChoiceRows } from "./choice-rows";

interface KindsProps {
  readonly kinds: readonly FunctionTypeView[];
  readonly canEdit: boolean;
}

type Target = ChoiceTarget<FunctionTypeView>;

/** The kinds, in the order the function form offers them, with the sheet one of them opens. */
function Kinds({ kinds, canEdit }: KindsProps) {
  const [target, setTarget] = useState<Target | null>(null);
  return (
    <>
      <ChoiceRows
        rows={kinds.map(({ id, key, name, isActive }) => ({
          id,
          name,
          isRetired: !isActive,
          spoken: isActive ? name : `${name}, no longer offered`,
          testID: `function-type-${key}`,
        }))}
        onOpen={
          canEdit ? (id) => setTarget(kinds.find((each) => each.id === id) ?? null) : undefined
        }
      />
      {canEdit ? (
        <Button
          variant="secondary"
          fullWidth
          onPress={() => setTarget("new")}
          testID="function-type-add"
        >
          Add one
        </Button>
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
 * The kinds of function a wedding may have (ALists, TW-93, D-313): what the team picks from as it plans one. Not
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
      <Text className="text-md">
        What a wedding’s days are made of. The team picks one for each.
      </Text>
      {kinds.data ? <Kinds kinds={kinds.data.items} canEdit={canEdit} /> : null}
      {kinds.isPending ? <Skeleton className="h-11 w-full rounded-lg" /> : null}
      {kinds.isError && !kinds.data ? (
        <ErrorState title="We couldn’t open this list" onRetry={() => void kinds.refetch()} />
      ) : null}
    </Panel>
  );
}
