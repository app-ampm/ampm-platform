import type { Money, RoomBlock, WeddingRoomBlocks } from "@ampm/core";
import { Section, Stack, Text } from "@ampm/ui";

import { RoomBlockRow, type RoomBlockRowProps } from "./room-block-row";

type Hotel = WeddingRoomBlocks["hotels"][number];

export interface HotelRoomsProps {
  readonly hotels: readonly Hotel[];
  readonly blocks: readonly RoomBlock[];
  /** What AMPM pays for each, by the rooms' id; null for whoever may not read it. */
  readonly rates: ReadonlyMap<string, Money> | null;
  readonly now: Date;
  /** What the reader may do about rooms; each left out where they may not. */
  readonly actionsOn: (
    block: RoomBlock,
  ) => Pick<RoomBlockRowProps, "onChange" | "onGiveBack" | "onSetOurRate">;
}

/**
 * The rooms of a wedding, hotel by hotel, the kinds one under another.
 *
 *   <HotelRooms hotels={hotels} blocks={blocks} rates={null} now={now} actionsOn={() => ({})} />
 */
export function HotelRooms({ hotels, blocks, rates, now, actionsOn }: HotelRoomsProps) {
  return hotels.map((hotel) => {
    const here = blocks.filter(({ hotelId }) => hotelId === hotel.id);
    return (
      <Section key={hotel.id} title={hotel.name} testID={`rooms-at-${hotel.id}`}>
        {here.length === 0 ? <Text>No rooms held here.</Text> : null}
        <Stack gap={9}>
          {here.map((block) => (
            <RoomBlockRow
              key={block.id}
              block={block}
              ourRate={rates ? (rates.get(block.id) ?? null) : undefined}
              now={now}
              {...actionsOn(block)}
            />
          ))}
        </Stack>
      </Section>
    );
  });
}
