import { useRouter } from "expo-router";

import { useWeddingFunctions } from "@ampm/api-client";
import { Button, FilterChip, ScrollRow } from "@ampm/ui";

import { weddingFunctionHref } from "@/features/weddings/weddings.format";

export interface FunctionStripProps {
  readonly projectId: string;
  /** The one the page is about. */
  readonly functionId: string;
  /** Opens the form for one more; left out for a reader who may not add one. */
  readonly onAdd: (() => void) | undefined;
}

/**
 * The wedding's functions over the page of one, to go from one to the next. It replaces the page as a tab does, so back
 * still returns to the list. Not drawn for a wedding with only this one, unless one more may be added.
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
      {shown.map(({ id, name }) => (
        <FilterChip
          key={id}
          label={name}
          selected={id === functionId}
          onPress={() => {
            if (id !== functionId) router.replace(weddingFunctionHref(projectId, id));
          }}
          testID={`function-strip-${id}`}
        />
      ))}
      {onAdd ? (
        <Button variant="link" size="sm" onPress={onAdd} className="ml-2" testID="function-add">
          Add a function
        </Button>
      ) : null}
    </ScrollRow>
  );
}
