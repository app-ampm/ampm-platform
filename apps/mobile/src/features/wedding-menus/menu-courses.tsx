import type { MenuVersionOf } from "@ampm/api-client";
import type { MenuCourses as Courses, MenuVersion } from "@ampm/core";
import { Button, ListItem, Row, Section } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { dishesWords } from "@/features/menus/menu-look";

import { AddDishesSheet } from "./add-dishes-sheet";
import { CourseSheet } from "./course-sheet";
import type { DishPlace } from "./courses";
import { DishSheet } from "./dish-sheet";

/** What is open over a draft: a course to begin, dishes to add to one, a course itself, or one dish. */
export type DraftTarget =
  | { readonly kind: "begin" }
  | { readonly kind: "add"; readonly course: string }
  | { readonly kind: "course"; readonly at: number }
  | { readonly kind: "dish"; readonly at: DishPlace };

type Open = (target: DraftTarget) => void;

interface CourseRowProps {
  readonly course: Courses[number];
  readonly at: number;
  readonly onOpen: Open;
}

function CourseRow({ course: { name, dishes }, at, onOpen }: CourseRowProps) {
  const testID = `course-${at}`;
  return (
    <ListItem
      tone="plain"
      title={name}
      titleLines={2}
      subtitle={dishesWords(dishes.length)}
      trailing={
        <Row gap={5}>
          <Button
            variant="link"
            onPress={() => onOpen({ kind: "add", course: name })}
            accessibilityLabel={`Add dishes to ${name}`}
            testID={`${testID}-add`}
          >
            Add dishes
          </Button>
          <Button
            variant="link"
            onPress={() => onOpen({ kind: "course", at })}
            accessibilityLabel={`Change the course ${name}`}
            testID={`${testID}-edit`}
          >
            Change
          </Button>
        </Row>
      }
      testID={testID}
    />
  );
}

export interface MenuCoursesProps {
  readonly courses: Courses;
  readonly onOpen: Open;
}

/**
 * The courses of a draft under its dishes, each with the way to add to it, call it something else or put it somewhere
 * else, and the way to begin one more.
 *
 *   <MenuCourses courses={version.courses} onOpen={setTarget} />
 */
export const MenuCourses = ({ courses, onOpen }: MenuCoursesProps) => (
  <Section
    title="Courses"
    trailing={
      <Button variant="link" onPress={() => onOpen({ kind: "begin" })} testID="menu-add-course">
        Add a course
      </Button>
    }
  >
    <RowList>
      {courses.map((course, at) => (
        <CourseRow key={course.name} {...{ course, at, onOpen }} />
      ))}
    </RowList>
  </Section>
);

/** What the sheet that adds dishes is open for; null while it is closed. */
function addingTo(target: DraftTarget | null): { readonly course: string | null } | null {
  if (target?.kind === "begin") return { course: null };
  return target?.kind === "add" ? { course: target.course } : null;
}

export interface DraftSheetsProps {
  readonly of: MenuVersionOf;
  readonly version: Pick<MenuVersion, "courses">;
  readonly target: DraftTarget | null;
  readonly onClose: () => void;
}

/** What a draft's rows and buttons open over it, one at a time. */
export function DraftSheets({ of, version: { courses }, target, onClose }: DraftSheetsProps) {
  return (
    <>
      <AddDishesSheet {...{ of, courses, onClose }} target={addingTo(target)} />
      <DishSheet
        {...{ of, onClose }}
        target={target?.kind === "dish" ? { courses, at: target.at } : null}
      />
      <CourseSheet
        {...{ of, onClose }}
        target={target?.kind === "course" ? { courses, at: target.at } : null}
      />
    </>
  );
}
