import { useState } from "react";

import { useMoveIncident } from "@ampm/api-client";
import { INCIDENT_TEXT_MAX, type DayFunction, type Incident } from "@ampm/core";
import { FactList, Input, Sheet, Stack, Text } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";
import { useIsCutOff } from "@/features/day-phone/use-is-cut-off";
import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { DayButton } from "@/features/wedding-day/day-button";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { fixedWords, lineFacts, placeWords } from "./incidents.format";
import { needSignal, photoWords } from "./photos.words";
import type { IncidentPermissions } from "./use-incident-permissions";

export interface FixedSheetProps {
  readonly projectId: string;
  readonly functions: readonly DayFunction[];
  readonly may: IncidentPermissions["may"];
  /** Null while the sheet is closed. */
  readonly target: Incident | null;
  readonly onClose: () => void;
}

/** One that is back is whose it was, or nobody's where nobody had it. */
const backTo = ({ holder }: Incident) => (holder === null ? "open" : "assigned");

function useFixed({ projectId, may, target, onClose }: FixedSheetProps) {
  const isOpen = target !== null;
  const incident = useAtOpening(isOpen, target);
  const [text, setText] = useState("");
  // Asked in the sheet itself: a second sheet over it would close with it on an iPhone (D-398).
  const [isBack, setBack] = useState(false);
  if (!isOpen && (isBack || text !== "")) {
    setBack(false);
    setText("");
  }
  const move = useMoveIncident(projectId);
  const change = useSheetChange(onClose);
  const to = (status: Incident["status"], title: string): void => {
    if (!incident || move.isPending) return;
    const words = textOrNull(withoutNul(text));
    const given = { status, text: words, version: incident.version };
    change(move, { incidentId: incident.id, move: given }, () => ({ title, tone: "success" }));
  };
  return {
    incident,
    text,
    setText,
    isBack,
    askBack: () => setBack(true),
    reopen: () => incident && to(backTo(incident), "It is open again"),
    close: () => to("closed", "Closed"),
    canReopen: incident !== null && may(incident, backTo(incident)),
    canClose: incident?.status === "resolved" && may(incident, "closed"),
    isPending: move.isPending,
  };
}

type Fixed = ReturnType<typeof useFixed>;

function Footer({ fixed }: { readonly fixed: Fixed }) {
  const { canReopen, canClose, isBack, isPending } = fixed;
  if (isBack) {
    return (
      <DayButton fullWidth loading={isPending} onPress={fixed.reopen} testID="incident-back-save">
        Open it again
      </DayButton>
    );
  }
  if (!canReopen && !canClose) return null;
  return (
    <Stack gap={2}>
      {canClose ? (
        <DayButton fullWidth loading={isPending} onPress={fixed.close} testID="incident-close">
          Close it
        </DayButton>
      ) : null}
      {canReopen ? (
        <DayButton fullWidth variant="ghost" onPress={fixed.askBack} testID="incident-back">
          It’s back
        </DayButton>
      ) : null}
    </Stack>
  );
}

/** Large enough to see without another window over the sheet. */
function FixedPhotos({ photos }: Pick<Incident, "photos">) {
  const isCutOff = useIsCutOff();
  if (photos.length === 0) return null;
  if (isCutOff) return <Text tone="muted">{needSignal(photos.length)}</Text>;
  return photos.map((photo) => (
    <Stack key={photo.id} gap={1.5}>
      <MediaImage
        uri={photo.webUrl}
        alt={`Photo by ${photo.by.name}`}
        cachePolicy="memory"
        className="h-56 w-full"
      />
      <Text tone="muted">{photoWords(photo, new Date())}</Text>
    </Stack>
  ));
}

/**
 * One that was fixed, with everything that was done; whoever runs the wedding closes it, and whoever had it says that it
 * is back (TW-75, AC-14.3).
 *
 *   <FixedSheet projectId={projectId} functions={functions} may={may} target={incident} onClose={close} />
 */
export function FixedSheet(props: FixedSheetProps) {
  const fixed = useFixed(props);
  const { incident, isBack, text, setText } = fixed;
  const place = incident && placeWords(incident, props.functions);
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={isBack ? "It’s back" : (incident?.title ?? "")}
      footer={<Footer fixed={fixed} />}
      testID="incident-fixed-sheet"
    >
      {isBack ? (
        <Input
          label="What is wrong again?"
          multiline
          value={text}
          onChangeText={setText}
          maxLength={INCIDENT_TEXT_MAX}
          testID="incident-back-words"
        />
      ) : incident ? (
        <Stack gap={3}>
          <Text weight="bold">{[place, fixedWords(incident).how].filter(Boolean).join(". ")}</Text>
          {incident.description ? <Text>{incident.description}</Text> : null}
          <FactList items={lineFacts(incident, new Date())} testID="incident-fixed-lines" />
          <FixedPhotos photos={incident.photos} />
        </Stack>
      ) : null}
    </Sheet>
  );
}
