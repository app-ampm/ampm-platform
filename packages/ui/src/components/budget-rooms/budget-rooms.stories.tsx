import { clientAmount, formatAmount } from "@ampm/core";

import { defineStories } from "../../stories/define";
import { Stack } from "../layout";
import { BudgetRooms, BudgetRoomsKey } from "./budget-rooms";

const ROOMS = [
  { id: "venue", name: "Venue and rooms", planned: 5630000, approved: 5630000, paid: 4000000 },
  { id: "food", name: "Food and drink", planned: 2400000, approved: 1420000, paid: 750000 },
  { id: "decor", name: "Décor", planned: 2200000, approved: 1850000, paid: 250000 },
  { id: "film", name: "Photography and film", planned: 980000, approved: 0, paid: 0 },
  { id: "music", name: "Music", planned: 800000, approved: 720000, paid: 0 },
  { id: "transport", name: "Transport", planned: 650000, approved: 650000, paid: 0 },
  { id: "makeup", name: "Makeup", planned: 420000, approved: 390000, paid: 0 },
  { id: "invitations", name: "Invitations", planned: 320000, approved: 280000, paid: 0 },
];
const inRupees = (rupees: number) => formatAmount(clientAmount(rupees * 100));

export const stories = defineStories({
  title: "BudgetRooms",
  stories: [
    {
      name: "Planned, approved and paid",
      description:
        "A bigger room is more money. Lines are approved, gold is paid. A table always stands under it.",
      render: () => (
        <Stack gap={4}>
          <BudgetRoomsKey hasPaid />
          <BudgetRooms rooms={ROOMS} formatAmount={inRupees} />
        </Stack>
      ),
    },
    {
      name: "What is paid isn’t known room by room",
      render: () => (
        <Stack gap={4}>
          <BudgetRoomsKey hasPaid={false} />
          <BudgetRooms
            rooms={ROOMS.map(({ id, name, planned, approved }) => ({
              id,
              name,
              planned,
              approved,
            }))}
            formatAmount={inRupees}
          />
        </Stack>
      ),
    },
  ],
});
