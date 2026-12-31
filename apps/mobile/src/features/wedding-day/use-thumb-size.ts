import { useLayoutAt, type ButtonSize } from "@ampm/ui";

/**
 * How large a button of the day's pages is: 56 tall on a phone, which is held in one hand in the sun, and at a desk what
 * the page has there.
 *
 *   const size = useThumbSize();
 *   <Button size={size}>Write what fixed it</Button>
 */
export function useThumbSize(atDesk: ButtonSize = "md"): ButtonSize {
  return useLayoutAt("md") ? atDesk : "lg";
}
