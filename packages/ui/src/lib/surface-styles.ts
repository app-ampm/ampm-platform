/**
 * Internal-only figures (cost, margin, internal notes): dashed gold, on the page or on ivory. Staff screens
 * only; a client screen never renders one (security.md: internal amounts never reach a client).
 *
 *   <div className={cn(internalPanelStyles, "rounded-lg p-4")}>…</div>
 */
export const internalPanelStyles =
  "border-1.5 border-dashed border-internal-edge bg-internal text-primary";

/**
 * A row or an inner card: one step further in than the card it sits in.
 *
 *   <View className={cn(flatTintStyles, "rounded-lg px-4 py-3")}>…</View>
 */
export const flatTintStyles = "bg-surface-inset";

/**
 * Every focusable control on the web: a 3px ring, 2 away, obsidian on ivory and gold on the page
 * (`shadow-halo` reads the scope's own colours), and no browser outline.
 *
 *   <Pressable className={cn("rounded-full", focusRingStyles)}>…</Pressable>
 */
export const focusRingStyles = "web:focus-visible:shadow-halo web:focus-visible:outline-none";

/**
 * The same focus ring on a part inside a focusable `group` (the box of a checkbox row, the track of a
 * switch, the pill inside a segment's or a chip's 44px target): the part shows the ring while its
 * pressable ancestor has keyboard focus. That ancestor takes `group web:outline-none`.
 */
export const groupFocusRingStyles = "web:group-focus-visible:shadow-halo";

/** The same ring drawn inside the part's edge, where what holds it cuts off the outside: a table's row. */
export const groupFocusRingInsideStyles = "web:group-focus-visible:shadow-halo-inside";

/**
 * A row or a picture that opens something, without a fill of its own: it darkens a little as the pointer
 * passes over it (it lightens on night) and more while it is pressed.
 *
 *   <Pressable className={cn("rounded", pressableRowStyles, focusRingStyles)}>…</Pressable>
 */
export const pressableRowStyles = [
  "web:cursor-pointer web:transition-colors web:duration-base web:motion-reduce:transition-none",
  "active:bg-primary/8 web:hover:bg-primary/5",
].join(" ");
