import type { MenuVersionOf } from "@ampm/api-client";
import { Button, Checkbox, Input, Select, Sheet, Stack, Text, Toggle } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { markName } from "@/features/menus/menu-look";
import { ChangeStep } from "@/features/weddings/change-step";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useLast } from "@/features/weddings/use-last";

import { withoutDish } from "./courses";
import {
  checkDish,
  courseChoices,
  coursesWith,
  DESCRIPTION_MAX,
  DISH_LABELS,
  DISH_MAX,
  DISH_ORDER,
  dishAt,
  dishesAround,
  draftFromDish,
  marksFor,
  placesAmong,
  withMark,
  type OpenedDish,
} from "./dishes-form";
import { FoodChoice } from "./food-choice";
import { useCoursesSave } from "./use-menu-writes";

export interface DishSheetProps {
  readonly of: MenuVersionOf;
  /** The dish it is open on; null while it is closed. */
  readonly target: OpenedDish | null;
  readonly onClose: () => void;
}

function useDishForm({ of, target, onClose }: DishSheetProps) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const sheet = useSheetDraft(isOpen, opened, draftFromDish);
  const { save, isPending } = useCoursesSave(of, onClose);
  const checks = useBlockedSave(DISH_LABELS, DISH_ORDER);
  const { draft } = sheet;
  const errors = checkDish(draft);
  const submit = (): void => {
    if (isPending || !opened) return;
    sheet.setShowErrors(hasErrors(errors));
    if (!checks.blocked(errors)) {
      save(coursesWith(opened, draft), `${draft.name.trim()} is saved`);
    }
  };
  const remove = (): void => {
    if (opened) {
      save(withoutDish(opened.courses, opened.at), `${dishAt(opened).name} is off the menu`);
    }
  };
  const error = sheet.showErrors ? errors.name : undefined;
  return { ...sheet, opened, error, fieldRef: checks.fieldRef, isPending, submit, remove };
}

type DishForm = ReturnType<typeof useDishForm>;
interface PartProps {
  readonly form: DishForm;
}

function WhatFields({ form: { draft, patch, error, fieldRef } }: PartProps) {
  return (
    <>
      <Input
        label={DISH_LABELS.name}
        required
        value={draft.name}
        onChangeText={(name) => patch({ name })}
        errorText={error}
        maxLength={DISH_MAX}
        ref={fieldRef("name")}
        testID="dish-name"
      />
      <Input
        label="What’s in it"
        value={draft.description}
        onChangeText={(description) => patch({ description })}
        placeholder="e.g. Mint chutney"
        maxLength={DESCRIPTION_MAX}
        testID="dish-description"
      />
      <FoodChoice
        label="What it is"
        value={draft.food}
        onChange={(food) => patch({ food })}
        testID="dish-food"
      />
    </>
  );
}

/** What a guest is told of it, and whether it has a counter of its own. */
function ToldFields({ form: { draft, patch } }: PartProps) {
  return (
    <>
      <Stack gap={1} role="group" aria-label="What guests are told">
        <Text variant="label">What guests are told</Text>
        {marksFor(draft.food).map((mark) => (
          <Checkbox
            key={mark}
            label={markName(mark)}
            checked={draft.marks.includes(mark)}
            onCheckedChange={(isOn) => patch({ marks: withMark(draft.marks, mark, isOn) })}
            testID={`dish-mark-${mark}`}
          />
        ))}
      </Stack>
      <Toggle
        value={draft.isLiveCounter}
        onValueChange={(isLiveCounter) => patch({ isLiveCounter })}
        label="Served at a live counter"
        testID="dish-live"
      />
    </>
  );
}

/** Which course it is in and where in that; another course takes it at its end until told otherwise. */
function PlaceFields({ form: { draft, patch, opened } }: PartProps) {
  if (!opened) return null;
  const { courses } = opened;
  return (
    <>
      {courses.length > 1 ? (
        <Select
          label="Course"
          value={draft.course}
          options={courseChoices(courses)}
          onChange={(course) =>
            patch({ course, place: String(dishesAround(opened, course).length) })
          }
          testID="dish-course"
        />
      ) : null}
      <Select
        label="Its place"
        value={draft.place}
        options={placesAmong(dishesAround(opened, draft.course))}
        onChange={(place) => patch({ place })}
        testID="dish-place"
      />
    </>
  );
}

/**
 * Change one dish of a draft, move it, or take it off the menu (TW-35).
 *
 *   <DishSheet of={of} target={target} onClose={close} />
 */
export function DishSheet(props: DishSheetProps) {
  const { target, onClose } = props;
  const form = useDishForm(props);
  const title = useLast(target ? dishAt(target).name : null);
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={title ?? "Dish"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="dish-submit">
          Save
        </Button>
      }
      testID="dish-sheet"
    >
      <Stack gap={4}>
        <WhatFields form={form} />
        <ToldFields form={form} />
        <PlaceFields form={form} />
        <ChangeStep
          label="Take it off the menu"
          what="It goes from this version. The versions before keep it."
          isDestructive
          isLoading={form.isPending}
          onPress={form.remove}
          testID="dish-remove"
        />
      </Stack>
    </Sheet>
  );
}
