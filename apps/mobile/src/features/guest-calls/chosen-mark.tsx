import { View } from "react-native";

/** Screen readers hear the row beside a list as selected in the app, and as the current one in a browser. */
export const CHOSEN_A11Y = {
  "aria-current": "true",
  accessibilityState: { selected: true },
} as const;

/**
 * The bar beside a row's rules that marks the one whose page shows next to the list (AGuestHelp, ACalls).
 *
 *   {isChosen ? <ChosenMark testID="help-chosen-mark" /> : null}
 */
export function ChosenMark({ testID }: { readonly testID: string }) {
  return (
    <View className="absolute inset-y-2.5 -left-3 w-1 rounded-full bg-brand" testID={testID} />
  );
}
