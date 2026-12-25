import { useState } from "react";

import type { MenuVersionOf } from "@ampm/api-client";
import type { ComparedCourse, MenuVersion } from "@ampm/core";
import { Button, EmptyState, Grid, Row } from "@ampm/ui";

import type { ComparedVersion } from "@/features/menus/compared-version";
import { CourseCard } from "@/features/menus/course-card";

import { AddDishesSheet } from "./add-dishes-sheet";
import { CourseSheet } from "./course-sheet";
import type { DishPlace } from "./courses";
import { DishSheet } from "./dish-sheet";

/** What is open over the courses: dishes added to one, one of them, or one dish. */
type Target =
  | { readonly kind: "add"; readonly course: string }
  | { readonly kind: "course"; readonly at: number }
  | { readonly kind: "dish"; readonly at: DishPlace };

export interface MenuCoursesProps {
  readonly of: MenuVersionOf;
  readonly version: MenuVersion;
  readonly compared: ComparedVersion;
  /** Whether its reader may change them: a draft, for whoever writes menus. */
  readonly canEdit: boolean;
  /** A new course is begun from the page's own button too, so its sheet is opened from there. */
  readonly isAddingCourse: boolean;
  readonly onCloseCourse: () => void;
}

interface ActionsProps {
  readonly name: string;
  readonly testID: string;
  readonly onAdd: () => void;
  readonly onEdit: () => void;
}

const CourseActions = ({ name, testID, onAdd, onEdit }: ActionsProps) => (
  <Row gap={2}>
    <Button
      variant="secondary"
      size="sm"
      icon="plus"
      onPress={onAdd}
      accessibilityLabel={`Add dishes to ${name}`}
      testID={`${testID}-add`}
    >
      Add
    </Button>
    <Button
      variant="secondary"
      size="sm"
      icon="edit"
      onPress={onEdit}
      accessibilityLabel={`Change the course ${name}`}
      testID={`${testID}-edit`}
    />
  </Row>
);

const NoCourses = ({ canEdit }: { readonly canEdit: boolean }) => (
  <EmptyState
    icon="utensils"
    title="No dishes yet"
    description={
      canEdit
        ? "Add a course with its dishes, one on each line. You can paste what the hotel sent."
        : "They show here once somebody writes them."
    }
    testID="menu-no-courses"
  />
);

type SheetsProps = Omit<MenuCoursesProps, "compared" | "canEdit"> & {
  readonly target: Target | null;
  readonly onClose: () => void;
};

/** What the courses' buttons open over them, one at a time. */
function CoursesSheets(props: SheetsProps) {
  const { of, version, target, onClose, isAddingCourse, onCloseCourse } = props;
  const { courses } = version;
  const added = target?.kind === "add" ? { course: target.course } : null;
  return (
    <>
      <AddDishesSheet
        {...{ of, courses }}
        target={isAddingCourse ? { course: null } : added}
        onClose={isAddingCourse ? onCloseCourse : onClose}
      />
      <DishSheet
        of={of}
        target={target?.kind === "dish" ? { courses, at: target.at } : null}
        onClose={onClose}
      />
      <CourseSheet
        of={of}
        target={target?.kind === "course" ? { courses, at: target.at } : null}
        onClose={onClose}
      />
    </>
  );
}

interface EditedCourseProps {
  readonly course: ComparedCourse;
  readonly at: number;
  /** Left out where the menu is only read. */
  readonly onOpen: ((target: Target) => void) | undefined;
}

function Course({ course, at, onOpen }: EditedCourseProps) {
  const testID = `course-${at}`;
  if (!onOpen) return <CourseCard course={course} testID={testID} />;
  const { name } = course;
  return (
    <CourseCard
      course={course}
      onDish={(dish) => onOpen({ kind: "dish", at: { course: at, dish } })}
      actions={
        <CourseActions
          {...{ name, testID }}
          onAdd={() => onOpen({ kind: "add", course: name })}
          onEdit={() => onOpen({ kind: "course", at })}
        />
      }
      testID={testID}
    />
  );
}

/**
 * The courses of the version that is looked at, a card each (Portal-Menu), with the ways to change them while it is a
 * draft.
 *
 *   <MenuCourses {...{ of, version, compared, canEdit }} isAddingCourse={isAdding} onCloseCourse={close} />
 */
export function MenuCourses({ compared, canEdit, ...props }: MenuCoursesProps) {
  const [target, setTarget] = useState<Target | null>(null);
  return (
    <>
      {compared.courses.length === 0 ? <NoCourses canEdit={canEdit} /> : null}
      <Grid columns={{ base: 1, md: 2, lg: 1, xl: 2 }} gap={4.5}>
        {compared.courses.map((course, at) => (
          <Course
            key={course.name}
            course={course}
            at={at}
            onOpen={canEdit ? setTarget : undefined}
          />
        ))}
      </Grid>
      {canEdit ? (
        <CoursesSheets {...props} target={target} onClose={() => setTarget(null)} />
      ) : null}
    </>
  );
}
