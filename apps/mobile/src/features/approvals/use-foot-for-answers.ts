import { useLargeText, useLayoutAt } from "@ampm/ui";

/**
 * Whether the answer stands along the foot of the screen: on a phone, except with the large text of its settings, where
 * three buttons of that size would leave no room to read what is being answered. It then stands in the page.
 *
 *   const hasFoot = useFootForAnswers();
 */
export function useFootForAnswers(): boolean {
  const isPhone = !useLayoutAt("md");
  return !useLargeText() && isPhone;
}
