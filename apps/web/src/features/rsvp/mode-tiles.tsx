import type { Ref } from "react";
import { travelMode, type TravelMode } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";
import { hiddenNativeInputStyles, peerFocusRingStyles, SiteIcon } from "@ampm/web-forms";

import { useRsvpCopy } from "./rsvp-copy";
import { MODE_ICON } from "./travel-lines";

interface ModeTileProps {
  readonly mode: TravelMode;
  readonly name: string;
  readonly isChosen: boolean;
  readonly onChoose: (mode: TravelMode) => void;
  readonly inputRef: Ref<HTMLInputElement> | undefined;
}

/** One way to go, as a native radio under its tile: midnight once it is chosen. */
function ModeTile({ mode, name, isChosen, onChoose, inputRef }: ModeTileProps) {
  const { travel } = useRsvpCopy();
  return (
    <label className="relative flex min-w-0">
      <input
        ref={inputRef}
        type="radio"
        name={name}
        value={mode}
        checked={isChosen}
        onChange={() => onChoose(mode)}
        className={hiddenNativeInputStyles}
      />
      <span
        className={cn(
          "flex min-w-0 flex-1 flex-col items-center justify-center gap-2 rounded-lg px-1 py-4",
          isChosen ? "on-night bg-surface text-primary" : "bg-surface-elevated text-primary",
          peerFocusRingStyles,
        )}
      >
        <SiteIcon name={MODE_ICON[mode]} className="size-6" />
        <span className={cn(textStyles({ variant: "label", tone: "inherit" }), "text-center")}>
          {travel.modes[mode]}
        </span>
      </span>
    </label>
  );
}

/**
 * How somebody goes, as three tiles beside each other (Rsvp-5-Travel). Nothing is chosen until they press one.
 *
 *   <ModeTiles name="arrival" value={way.mode} onChange={(mode) => setWay("arrival", { mode })} />
 */
export function ModeTiles({
  name,
  value,
  onChange,
  firstTile,
}: {
  readonly name: string;
  readonly value: TravelMode | null;
  readonly onChange: (mode: TravelMode) => void;
  /** The first tile, for the focus once the choice is taken back. */
  readonly firstTile: Ref<HTMLInputElement>;
}) {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {travelMode.options.map((mode, index) => (
        <ModeTile
          key={mode}
          mode={mode}
          name={`rsvp-${name}`}
          isChosen={mode === value}
          onChoose={onChange}
          inputRef={index === 0 ? firstTile : undefined}
        />
      ))}
    </div>
  );
}
