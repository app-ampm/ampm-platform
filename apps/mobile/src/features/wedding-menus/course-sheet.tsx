import type { MenuVersionOf } from "@ampm/api-client";
import { Button, Input, Select, Sheet, Stack } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { dishesWords } from "@/features/menus/menu-look";
import { ChangeStep } from "@/features/weddings/change-step";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useLast } from "@/features/weddings/use-last";

import { withCourseAt, withoutCourse } from "./courses";
import {
  checkCourse,
  COURSE_LABELS,
  COURSE_MAX,
  COURSE_ORDER,
  draftFromCourse,
  placesAmong,
  type OpenedCourse,
} from "./dishes-form";
import { useCoursesSave } from "./use-menu-writes";

export interface CourseSheetProps {
  readonly of: MenuVersionOf;
  /** The course it is open on; null while it is closed. */
  readonly target: OpenedCourse | null;
  readonly onClose: () => void;
}

const NONE_OPEN: OpenedCourse = { courses: [], at: 0 };

function useCourseForm({ of, target, onClose }: CourseSheetProps) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target) ?? NONE_OPEN;
  const sheet = useSheetDraft(isOpen, opened, draftFromCourse);
  const { save, isPending } = useCoursesSave(of, onClose);
  const checks = useBlockedSave(COURSE_LABELS, COURSE_ORDER);
  const { courses, at } = opened;
  const errors = checkCourse(opened, sheet.draft);
  const name = sheet.draft.name.trim();
  const submit = (): void => {
    if (isPending) return;
    sheet.setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    save(withCourseAt(courses, at, name, Number(sheet.draft.place)), `${name} is saved`);
  };
  const remove = (): void =>
    save(withoutCourse(courses, at), `${courses[at]?.name ?? "The course"} is off the menu`);
  const error = sheet.showErrors ? errors.name : undefined;
  return { ...sheet, opened, error, fieldRef: checks.fieldRef, isPending, submit, remove };
}

function CourseFields({ form }: { readonly form: ReturnType<typeof useCourseForm> }) {
  const { draft, patch, opened, error, fieldRef } = form;
  const { courses, at } = opened;
  const others = courses.filter((_course, index) => index !== at).map(({ name }) => name);
  return (
    <>
      <Input
        label={COURSE_LABELS.name}
        required
        value={draft.name}
        onChangeText={(name) => patch({ name })}
        errorText={error}
        maxLength={COURSE_MAX}
        ref={fieldRef("name")}
        testID="course-name"
      />
      {others.length > 0 ? (
        <Select
          label="Its place"
          value={draft.place}
          options={placesAmong(others)}
          onChange={(place) => patch({ place })}
          testID="course-place"
        />
      ) : null}
    </>
  );
}

/**
 * Change what a course of a draft is called or where it stands, or take it off with its dishes (TW-35).
 *
 *   <CourseSheet of={of} target={target} onClose={close} />
 */
export function CourseSheet(props: CourseSheetProps) {
  const { target, onClose } = props;
  const form = useCourseForm(props);
  const { opened, isPending, submit, remove } = form;
  const count = opened.courses[opened.at]?.dishes.length ?? 0;
  const title = useLast(target ? (target.courses[target.at]?.name ?? null) : null);
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={title ?? "Course"}
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="course-submit">
          Save
        </Button>
      }
      testID="course-sheet"
    >
      <Stack gap={4}>
        <CourseFields form={form} />
        <ChangeStep
          label="Take it off the menu"
          what={`It goes with its ${dishesWords(count)}.`}
          isDestructive
          isLoading={isPending}
          onPress={remove}
          testID="course-remove"
        />
      </Stack>
    </Sheet>
  );
}
