/**
 * A full-area state (nothing here, nothing matches, couldn't load, no signal): a card you read, with 12
 * between its parts, everything starting at the left as the rest of the screen does. `flex` keeps the
 * column on the web's DOM too.
 */
export const stateViewStyles = "flex flex-col items-start gap-3 p-6 md:px-6.5";

/** The arch over an empty state: 110 by 122 with its gold edge. */
export const STATE_PICTURE = { width: 110, height: 122 } as const;
