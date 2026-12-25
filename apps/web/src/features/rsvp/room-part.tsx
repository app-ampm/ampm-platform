import type { RsvpKeptRoom, RsvpKnownRooms, RsvpStay } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";
import { ChoiceSegments, SiteIcon, TextAreaField } from "@ampm/web-forms";
import { RSVP_WISHES_MAX } from "@ampm/core";

import { Artwork } from "@/components/site/artwork";

import { useRsvpCopy } from "./rsvp-copy";
import type { TravelDraft } from "./rsvp-draft";
import { listed, shortDates } from "./rsvp-format";
import { RSVP_ROUTES } from "./rsvp-routes";
import { TextLink } from "./text-link";
import { roomLine } from "./travel-lines";

/** The rooms that are kept for them, under the palace's windows (Rsvp-5-Travel). */
function KeptRooms({ rooms }: { readonly rooms: readonly RsvpKeptRoom[] }) {
  const copy = useRsvpCopy();
  return (
    <section
      aria-labelledby="rsvp-rooms"
      className="overflow-hidden rounded-xl bg-surface-elevated"
    >
      <Artwork name="wide-front" className="h-28 w-full" />
      <div className="flex flex-col gap-2 px-4 pb-1.5 pt-3.5">
        <h2 id="rsvp-rooms" className={textStyles({ variant: "heading" })}>
          {copy.rooms.kept(rooms.length)}
        </h2>
        <ul className="flex flex-col gap-2">
          {rooms.map((room) => {
            const { key } = roomLine(room, copy);
            const days = shortDates(room.checkIn, room.checkOut, copy.locale);
            return (
              <li key={key} className="flex flex-col">
                <span className={cn(textStyles({ tone: "primary" }), "break-words")}>
                  {listed(room.people, copy.locale)}
                </span>
                <span className={textStyles({ variant: "bodySmall", tone: "muted" })}>
                  {`${room.hotel}, ${days}`}
                </span>
              </li>
            );
          })}
        </ul>
        <TextLink before="" words={copy.rooms.changeWho} href={RSVP_ROUTES.ask} />
      </div>
    </section>
  );
}

/** What was said of a room already, by them or by the team for them. */
function SaidRoom({ needsRoom }: Pick<RsvpStay, "needsRoom">) {
  const { rooms, travel } = useRsvpCopy();
  return (
    <div className="rounded-xl bg-surface-elevated px-4 pb-1 pt-3.5">
      <div className="flex items-start gap-3.5">
        <SiteIcon name="bed" className="mt-0.5 text-accent" />
        <div className="flex min-w-0 flex-col">
          <p className={textStyles({ tone: "primary" })}>{rooms.said[needsRoom]}</p>
          {needsRoom === "yes" ? (
            <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>{rooms.soon}</p>
          ) : null}
        </div>
      </div>
      <TextLink before={travel.known} words={travel.change} href={RSVP_ROUTES.ask} />
    </div>
  );
}

export interface RoomPartProps {
  readonly rooms: RsvpKnownRooms;
  readonly said: Pick<TravelDraft, "needsRoom" | "wishes">;
  readonly onChange: (change: Partial<Pick<TravelDraft, "needsRoom" | "wishes">>) => void;
}

/**
 * Where the household sleeps: the rooms kept for it, or whether it needs one, asked once.
 *
 *   <RoomPart rooms={household.rooms} said={travel} onChange={setRoom} />
 */
export function RoomPart({ rooms, said: { needsRoom, wishes }, onChange }: RoomPartProps) {
  const { rooms: copy, travel } = useRsvpCopy();
  if (rooms.kept.length > 0) return <KeptRooms rooms={rooms.kept} />;
  if (rooms.needsRoom !== "unknown") return <SaidRoom needsRoom={rooms.needsRoom} />;
  return (
    <div className="flex flex-col gap-3.5">
      <ChoiceSegments
        name="rsvp-room"
        legend={copy.question}
        look="outline"
        options={(["yes", "no"] as const).map((value) => ({ value, label: copy.answers[value] }))}
        value={needsRoom ?? ""}
        onChange={({ target }) =>
          onChange({
            needsRoom: target.value === "yes" || target.value === "no" ? target.value : null,
          })
        }
        clearLabel={travel.clear}
      />
      {needsRoom === "yes" ? (
        <TextAreaField
          id="rsvp-wishes"
          label={copy.wishes}
          help={copy.wishesHelp}
          rows={2}
          value={wishes}
          onChange={({ target }) => onChange({ wishes: target.value.slice(0, RSVP_WISHES_MAX) })}
        />
      ) : null}
    </div>
  );
}
