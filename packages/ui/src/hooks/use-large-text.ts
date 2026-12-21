import { useWindowDimensions } from "react-native";

/** Past iOS's largest ordinary size (1.35) and Android's (1.3) stand the accessibility sizes. */
const LARGE = 1.36;

/**
 * True when the person has set their phone's text to one of the accessibility sizes. A line that is cut
 * to fit beside something else then loses its meaning ("My e…"), so parts stack instead of sharing a row.
 * Always false in a browser, where zoom widens everything together.
 */
export function useLargeText(): boolean {
  return useWindowDimensions().fontScale >= LARGE;
}
