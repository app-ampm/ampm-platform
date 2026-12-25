import type { MenuVersionOf } from "@ampm/api-client";
import type { MenuCourses } from "@ampm/core";
import { Button, Input, Sheet, Stack } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";

import { withDishes } from "./courses";
import {
  checkDishes,
  COURSE_MAX,
  DISHES_LABELS as LABELS,
  DISHES_ORDER,
  dishesFrom,
  draftForDishes,
} from "./dishes-form";
import { FoodChoice } from "./food-choice";
import { useCoursesSave } from "./use-menu-writes";

const TEXT_MAX = 20_000;

export interface AddDishesSheetProps {
  readonly of: MenuVersionOf;
  readonly courses: MenuCourses;
  /** What it is open for: dishes for this course, or for a new one where it is null; null while it is closed. */
  readonly target: { readonly course: string | null } | null;
  readonly onClose: () => void;
}

function useDishesForm({ of, courses, target, onClose }: AddDishesSheetProps) {
  const isOpen = target !== null;
  const course = useAtOpening(isOpen, target)?.course ?? null;
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, course, draftForDishes);
  const { save, isPending } = useCoursesSave(of, onClose);
  const checks = useBlockedSave(LABELS, DISHES_ORDER);
  const errors = checkDishes(courses, draft, course === null);
  const submit = (): void => {
    if (isPending) return;
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const dishes = dishesFrom(draft.text, draft.food);
    const name = draft.course.trim();
    const more = `${name} has ${dishes.length} more ${dishes.length === 1 ? "dish" : "dishes"}`;
    save(withDishes(courses, name, dishes), course === null ? `${name} is on the menu` : more);
  };
  const shown = showErrors ? errors : { course: undefined, text: undefined };
  return { course, draft, patch, errors: shown, fieldRef: checks.fieldRef, isPending, submit };
}

function DishesFields({ form }: { readonly form: ReturnType<typeof useDishesForm> }) {
  const { course, draft, patch, errors, fieldRef } = form;
  return (
    <Stack gap={4}>
      {course === null ? (
        <Input
          label={LABELS.course}
          required
          value={draft.course}
          onChangeText={(name) => patch({ course: name })}
          placeholder="e.g. To start"
          errorText={errors.course}
          maxLength={COURSE_MAX}
          ref={fieldRef("course")}
          testID="dishes-course"
        />
      ) : null}
      <Input
        label={LABELS.text}
        required
        multiline
        value={draft.text}
        onChangeText={(text) => patch({ text })}
        placeholder={"e.g. Paneer tikka - Mint chutney\nCorn and cheese seekh"}
        helpText="One on each line. After a dash, what’s in it."
        errorText={errors.text}
        maxLength={TEXT_MAX}
        ref={fieldRef("text")}
        testID="dishes-text"
      />
      <FoodChoice
        label="What they are"
        value={draft.food}
        onChange={(food) => patch({ food })}
        testID="dishes-food"
      />
    </Stack>
  );
}

/**
 * Add dishes to a course, or a course with its first dishes (TW-35): one on each line, as a hotel sends its menu, all of
 * them vegetarian or none. What else is said of one is written on its own sheet.
 *
 *   <AddDishesSheet {...{ of, courses }} target={{ course: "Dinner" }} onClose={close} />
 */
export function AddDishesSheet(props: AddDishesSheetProps) {
  const form = useDishesForm(props);
  const { course, isPending, submit } = form;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={course ? `Add to ${course}` : "Add a course"}
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="dishes-submit">
          {course ? "Add the dishes" : "Add the course"}
        </Button>
      }
      testID="dishes-sheet"
    >
      <DishesFields form={form} />
    </Sheet>
  );
}
