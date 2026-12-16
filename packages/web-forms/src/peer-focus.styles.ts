/**
 * A native control that is hidden for sight but not for keyboards or screen readers, laid over its whole
 * label (the pill, or the tick's row) and painted on top at no opacity. Absolute positioning on purpose:
 * a 1px `sr-only` input sat just outside its label, so explore-by-touch (VoiceOver on iOS, TalkBack)
 * never found it under the pill and drew its focus box as a dot beside it (found in HF-G12). The label
 * around it must be `relative`. The visible part comes just after it, to take the `peer` focus ring.
 *
 *   <label className="relative …">
 *     <input type="checkbox" className={hiddenNativeInputStyles} />
 *     <span aria-hidden className={cn(checkboxBoxStyles({ checked }), peerFocusRingStyles)} />
 *   </label>
 */
export const hiddenNativeInputStyles =
  "peer absolute inset-0 z-raised m-0 cursor-pointer appearance-none opacity-0 disabled:cursor-default";

/**
 * The kit's focus ring (gold border, gold 18% halo) on the visible part of a hidden native control
 * (`hiddenNativeInputStyles`, just before the part): the radios behind the pill choices and the
 * checkboxes behind the Peacock Night boxes.
 *
 *   <input type="checkbox" className={hiddenNativeInputStyles} />
 *   <span aria-hidden className={cn(checkboxBoxStyles({ checked }), peerFocusRingStyles)} />
 */
export const peerFocusRingStyles = "peer-focus-visible:border-brand peer-focus-visible:shadow-halo";
