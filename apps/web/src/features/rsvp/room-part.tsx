import { RSVP_WISHES_MAX, type RsvpKeptRoom, type RsvpKnownRooms, type RsvpStay } from "@ampm/core";
import { TextAreaField } from "@ampm/web-forms";
import { cn, textStyles } from "@ampm/ui/styles";

import { HeadedChoice } from "./headed-choice";
import { LineList, RowWords, ruledRowStyles } from "./line-list";
import { useRsvpCopy } from "./rsvp-copy";
import type { TravelDraft } from "./rsvp-draft";
import { listed } from "./rsvp-format";
import { RSVP_ROUTES } from "./rsvp-routes";
import { TextLink } from "./text-link";
import { roomLine } from "./travel-lines";

/** The rooms that are kept for them: who sleeps in each, and where and when. */
function KeptRooms({ rooms }: { readonly rooms: readonly RsvpKeptRoom[] }) {
  const copy = useRsvpCopy();
  return (
    <section aria-labelledby="rsvp-rooms" className="flex flex-col gap-3.5">
      <h2 id="rsvp-rooms" className={cn(textStyles({ variant: "heading" }), "text-3xl")}>
        {copy.rooms.kept(rooms.length)}
      </h2>
      <div className="flex flex-col gap-1.5">
        <ul>
          {rooms.map((room) => {
            const { key, words } = roomLine(room, copy);
            return (
              <li key={key} className={ruledRowStyles}>
                <RowWords title={listed(room.people, copy.locale)} lines={[words]} />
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
  const more = needsRoom === "yes" ? [rooms.soon] : [];
  return (
    <LineList lines={[{ key: "room", part: null, words: rooms.said[needsRoom], more }]}>
      <TextLink before={travel.known} words={travel.change} href={RSVP_ROUTES.ask} />
    </LineList>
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
    <HeadedChoice
      name="room"
      title={copy.question}
      options={(["yes", "no"] as const).map((value) => ({ value, label: copy.answers[value] }))}
      value={needsRoom}
      onChange={(next) => onChange({ needsRoom: next })}
      clearLabel={travel.clear}
    >
      {needsRoom === "yes" ? (
        <TextAreaField
          id="rsvp-wishes"
          label={copy.wishes}
          help={copy.wishesHelp}
          rows={3}
          value={wishes}
          onChange={({ target }) => onChange({ wishes: target.value.slice(0, RSVP_WISHES_MAX) })}
        />
      ) : null}
    </HeadedChoice>
  );
}
