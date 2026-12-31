import { cn, textStyles } from "@ampm/ui/styles";

import { Band, SectionHeading } from "@/components/site";

import {
  HOTEL_CONSULTANCY_COPY as COPY,
  SAMPLE_HOTELS,
  SHORTLIST_ROWS,
  VIEW_LABEL,
  type SampleHotel,
} from "./hotel-consultancy-content";
import { SHORTLIST_HEADING_ID } from "./hotel-consultancy-ids";

const CELL = "border-t border-subtle py-4 pr-5 text-left align-top";
const ROW_LABEL = cn(textStyles({ tone: "muted" }), CELL, "font-normal");
const SMALL = cn(textStyles({ tone: "body" }), "text-md lg:text-md");

function TableHead() {
  return (
    <thead>
      <tr>
        <td
          className={cn(
            textStyles({ variant: "bodySmall", tone: "muted" }),
            "pb-4 pr-5 align-bottom",
          )}
        >
          {COPY.shortlistCaption}
        </td>
        {SAMPLE_HOTELS.map(({ name }) => (
          <th
            key={name}
            scope="col"
            className={cn(
              textStyles({ variant: "title" }),
              "pb-4 pr-5 text-left align-bottom text-2xl xl:text-3xl",
            )}
          >
            {name}
          </th>
        ))}
      </tr>
    </thead>
  );
}

/** The sample as a table, from a tablet. */
function ShortlistTable() {
  return (
    <table className="hidden w-full table-fixed md:table">
      <caption className="sr-only">{COPY.shortlistCaption}</caption>
      <TableHead />
      <tbody>
        {SHORTLIST_ROWS.map(({ label, of }) => (
          <tr key={label}>
            <th scope="row" className={ROW_LABEL}>
              {label}
            </th>
            {SAMPLE_HOTELS.map((hotel) => (
              <td key={hotel.name} className={cn(textStyles(), CELL, "tabular-nums")}>
                {of(hotel)}
              </td>
            ))}
          </tr>
        ))}
        <tr className="border-b border-subtle">
          <th scope="row" className={ROW_LABEL}>
            {VIEW_LABEL}
          </th>
          {SAMPLE_HOTELS.map(({ name, verdict, why }) => (
            <td key={name} className={CELL}>
              <strong className={cn(textStyles({ weight: "bold", tone: "accent" }), "block")}>
                {verdict}
              </strong>
              <span className={SMALL}>{why}</span>
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

/** One hotel as a card on a phone, AMPM's verdict first; the recommended one is on ivory. */
function HotelCard({ hotel, isFirst }: { readonly hotel: SampleHotel; readonly isFirst: boolean }) {
  const { name, rooms, venues, largest, rates, checked, verdict, why } = hotel;
  return (
    <li
      className={cn(
        "flex flex-col gap-1.5 rounded px-5 py-5.5 text-primary",
        isFirst ? "on-paper bg-surface" : "bg-surface-elevated",
      )}
    >
      <p className={textStyles({ variant: "caption", tone: "accent", weight: "bold" })}>
        {verdict}
      </p>
      <h3 className={cn(textStyles({ variant: "title" }), "text-3xl")}>{name}</h3>
      <p className={textStyles({ variant: "bodySmall" })}>
        {`${rooms} rooms, ${venues} venues, up to ${largest} guests`}
        <br />
        {`${rates}, rates checked ${checked}`}
      </p>
      <p className={cn(SMALL, "mt-1.5")}>{why}</p>
    </li>
  );
}

/** What a family receives, as a sample: three hotels nobody owns, line by line, and what AMPM makes of each. */
export function ShortlistSection() {
  return (
    <Band labelledBy={SHORTLIST_HEADING_ID} className="gap-5 pt-0 md:gap-10 md:pt-0 xl:pt-0">
      <SectionHeading id={SHORTLIST_HEADING_ID}>{COPY.shortlistTitle}</SectionHeading>
      <p className={cn(textStyles({ variant: "bodySmall", tone: "muted" }), "md:hidden")}>
        {COPY.shortlistCaption}
      </p>
      <ShortlistTable />
      <ul className="flex flex-col gap-3 md:hidden">
        {SAMPLE_HOTELS.map((hotel, index) => (
          <HotelCard key={hotel.name} hotel={hotel} isFirst={index === 0} />
        ))}
      </ul>
    </Band>
  );
}
