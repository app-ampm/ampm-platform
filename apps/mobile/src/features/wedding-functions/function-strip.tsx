import { useWeddingFunctions } from "@ampm/api-client";
import { Button, FilterChip, ScrollRow } from "@ampm/ui";
import { useRouter } from "expo-router";

import { weddingFunctionHref } from "@/features/weddings/weddings.format";

import { functionLook } from "./function-look";

export interface FunctionStripProps {
  readonly projectId: string;
  /** The one the page is about: it has its colour, the others their marks. */
  readonly functionId: string;
  /** Opens the form for one more; left out for a reader who may not add one. */
  readonly onAdd: (() => void) | undefined;
}

/**
 * The wedding's functions over the page of one (Admin-Function), to go from one to the next. It replaces the
 * page as a tab does, so back still returns to the list. Not drawn for a wedding with only this one,
 * unless one more may be added.
 *
 *   <FunctionStrip projectId={wedding.id} functionId={fn.id} onAdd={add} />
 */
export function FunctionStrip({ projectId, functionId, onAdd }: FunctionStripProps) {
  const router = useRouter();
  const functions = useWeddingFunctions(projectId).data?.items ?? [];
  const shown = functions.filter(({ id, status }) => status !== "cancelled" || id === functionId);
  if (shown.length < 2 && !onAdd) return null;
  return (
    <ScrollRow accessibilityLabel="The wedding’s functions" testID="function-strip">
      {shown.map(({ id, name, type, status }) => (
        <FilterChip
          key={id}
          of={status === "cancelled" ? undefined : functionLook(type).colour}
          label={name}
          selected={id === functionId}
          onPress={() => {
            if (id !== functionId) router.replace(weddingFunctionHref(projectId, id));
          }}
          testID={`function-strip-${id}`}
        />
      ))}
      {onAdd ? (
        <Button variant="secondary" size="sm" icon="plus" onPress={onAdd} testID="function-add">
          Add a function
        </Button>
      ) : null}
    </ScrollRow>
  );
}
