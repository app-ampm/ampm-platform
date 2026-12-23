import { useTakeRequest } from "@ampm/api-client";
import type { StaffClientRequest } from "@ampm/core";
import { Button, type ButtonProps } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface TakeRequestButtonProps extends Pick<
  ButtonProps,
  "variant" | "size" | "fullWidth"
> {
  readonly request: Pick<StaffClientRequest, "id" | "title" | "takenBy">;
  /** Told once it is theirs. */
  readonly onTaken?: ((requestId: string) => void) | undefined;
}

/**
 * Takes a request on, or over from whoever has it (Admin-Requests). The family reads that it is being checked.
 *
 *   {can.canTake ? <TakeRequestButton request={request} /> : null}
 */
export function TakeRequestButton({ request, onTaken, ...look }: TakeRequestButtonProps) {
  const { id, title, takenBy } = request;
  const take = useTakeRequest();
  const change = useSheetChange(() => onTaken?.(id));
  return (
    <Button
      {...look}
      loading={take.isPending}
      onPress={() => change(take, id, () => ({ title: "It’s yours now", tone: "success" }))}
      accessibilityLabel={`${takenBy ? "Take over" : "Take"} “${title}”`}
      testID={`request-take-${id}`}
    >
      {takenBy ? "Take it over" : "Take it"}
    </Button>
  );
}
