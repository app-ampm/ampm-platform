import { renderWithProviders, screen } from "../../test/render";
import { BookingSteps, type BookingStep } from "./booking-steps";

const STEPS: readonly BookingStep[] = [
  { key: "held", label: "Rooms held", state: "done", day: "11 January", who: "Done" },
  {
    key: "signed",
    label: "Contract signed",
    detail: "Read it, sign it and send it back.",
    state: "current",
    day: "By 22 January",
    who: "Yours to do",
    isYours: true,
    quietAfter: "Nothing for you to do from February to October.",
  },
  { key: "confirmed", label: "Booking confirmed", state: "upcoming", who: "The hotel does this" },
];

const show = () =>
  renderWithProviders(
    <BookingSteps
      steps={STEPS}
      end={{ label: "19 November, your first night", icon: "bed" }}
      testID="booking"
    />,
  );

describe("BookingSteps", () => {
  it("reads each step with its state, its day and whose it is", async () => {
    await show();
    expect(screen.getByLabelText("Rooms held, done, 11 January")).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        "Contract signed, current step, By 22 January, Yours to do, Read it, sign it and send it back.",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText("Booking confirmed, not started, The hotel does this"),
    ).toBeOnTheScreen();
  });

  it("numbers what is still to come, and says where it leads", async () => {
    await show();
    expect(screen.queryByText("1", { includeHiddenElements: true })).toBeNull();
    expect(screen.getByText("2", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText("3", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText("Nothing for you to do from February to October.")).toBeOnTheScreen();
    expect(screen.getByText("19 November, your first night")).toBeOnTheScreen();
  });

  it("says in gold what is the reader’s to do, until it is done", async () => {
    await show();
    expect(screen.getByText("Yours to do").props.className).toContain("text-accent");
    expect(screen.getByText("The hotel does this").props.className).toContain("text-muted");
  });
});
