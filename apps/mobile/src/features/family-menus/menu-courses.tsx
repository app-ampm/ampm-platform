import type { ComparedCourse } from "@ampm/core";
import { Card, Grid, Stack, Text, useLayoutAt } from "@ampm/ui";

import { CourseDishes } from "@/features/menus/course-dishes";

/** The whole menu as it would lie on the table (AMenu): every course on one ivory card, two beside each other from 768. */
export function MenuCourses({ courses }: { readonly courses: readonly ComparedCourse[] }) {
  const isWide = useLayoutAt("md");
  return (
    <Card
      tone="ivory"
      padding="none"
      className="rounded-md px-5.5 py-6 md:px-9 md:py-9 xl:px-14 xl:py-12"
      testID="menu-paper"
    >
      <Grid columns={{ base: 1, md: 2, lg: 2, xl: 2 }} gap={isWide ? 12 : 9}>
        {courses.map((course, at) => (
          <Stack key={course.name} gap={2} testID={`course-${at}`}>
            <Text variant="heading" className="font-display-semibold md:text-4xl">
              {course.name}
            </Text>
            <CourseDishes dishes={course.dishes} testID={`course-${at}`} />
          </Stack>
        ))}
      </Grid>
    </Card>
  );
}
