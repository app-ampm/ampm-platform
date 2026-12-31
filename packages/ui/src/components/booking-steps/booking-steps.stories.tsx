import { defineStories } from "../../stories/define";
import { BookingSteps } from "./booking-steps";

export const stories = defineStories({
  title: "BookingSteps",
  stories: [
    {
      name: "A hotel’s booking, the contract next",
      render: () => (
        <BookingSteps
          steps={[
            {
              key: "held",
              label: "Rooms and venues held",
              detail: "The hotel is keeping them for you.",
              state: "done",
              day: "11 January",
              who: "Done",
            },
            {
              key: "signed",
              label: "Contract signed",
              detail: "Read it, sign it and send it back.",
              state: "current",
              day: "By 22 January",
              who: "Yours to do",
              isYours: true,
            },
            {
              key: "confirmed",
              label: "Booking confirmed",
              detail: "The hotel confirms in writing.",
              state: "upcoming",
              day: "By 5 February",
              who: "The hotel does this",
              quietAfter: "Nothing for you to do from February to October.",
            },
            {
              key: "rooms",
              label: "Room list sent",
              detail: "Tell us who sleeps where.",
              state: "upcoming",
              day: "By 15 October",
              who: "Yours to do",
              isYours: true,
            },
          ]}
          end={{ label: "19 November, your first night", icon: "bed" }}
        />
      ),
    },
  ],
});
