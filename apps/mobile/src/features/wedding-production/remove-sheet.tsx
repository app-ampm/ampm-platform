import { useRemoveArtist, useRemoveArtistFile, useRemoveProductionItem } from "@ampm/api-client";
import type { ArtistBooking, ArtistFile, ProductionItem } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { thingName } from "./production.format";

/** What is asked about: an act, a thing a stage needs, or a paper of an act. */
export type RemoveTarget =
  | { readonly kind: "act"; readonly act: ArtistBooking }
  | { readonly kind: "thing"; readonly item: ProductionItem }
  | { readonly kind: "file"; readonly act: ArtistBooking; readonly file: ArtistFile };

export interface RemoveSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly target: RemoveTarget | null;
  readonly onClose: () => void;
}

function wordsOf(target: RemoveTarget): { readonly name: string; readonly description: string } {
  if (target.kind === "file") {
    return { name: target.file.title, description: "It goes for the whole team." };
  }
  return target.kind === "act"
    ? {
        name: target.act.performance,
        description: "Its papers go with it. An act that was agreed is better called off.",
      }
    : {
        name: thingName(target.item),
        description: "One that was there and is taken down again keeps its place on the list.",
      };
}

function useRemove({ projectId, target, onClose }: RemoveSheetProps) {
  const act = useRemoveArtist(projectId);
  const thing = useRemoveProductionItem(projectId);
  const file = useRemoveArtistFile(projectId);
  const change = useSheetChange(onClose);
  const isPending = act.isPending || thing.isPending || file.isPending;
  const submit = (): void => {
    if (!target || isPending) return;
    const { name } = wordsOf(target);
    const said = () => ({ title: `${name} is off the list`, tone: "success" }) as const;
    if (target.kind === "act") return change(act, target.act.id, said);
    if (target.kind === "thing") return change(thing, target.item.id, said);
    change(file, { artistId: target.act.id, fileId: target.file.id }, said);
  };
  return { isPending, submit };
}

/**
 * Take away an act, a thing or a paper for good, once more is asked.
 *
 *   <RemoveSheet projectId={projectId} target={{ kind: "act", act }} onClose={close} />
 */
export function RemoveSheet(props: RemoveSheetProps) {
  const { isPending, submit } = useRemove(props);
  const shown = useLast(props.target);
  const words = shown ? wordsOf(shown) : { name: "this", description: "" };
  return (
    <ConfirmSheet
      open={props.target !== null}
      onClose={props.onClose}
      title={`Take off ${words.name}?`}
      description={words.description}
      confirmLabel="Take it off"
      cancelLabel="Keep it"
      destructive
      loading={isPending}
      onConfirm={submit}
      testID="production-remove"
    />
  );
}
