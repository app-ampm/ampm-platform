/**
 * The side of a drawing that is stretched over whatever it is laid on (`preserveAspectRatio="none"`). Large enough for
 * Safari, which paints a page in pieces and leaves a drawing one by one out of every piece after the first.
 */
export const STRETCHED_SIDE = 100;

/** Its `viewBox`. */
export const STRETCHED_BOX = `0 0 ${STRETCHED_SIDE} ${STRETCHED_SIDE}`;
