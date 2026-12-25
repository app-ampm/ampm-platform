import { useEffect } from "react";

/** How many waiting pages are on screen: the picture stays over them. */
let waiting = 0;

/**
 * Takes the picture of `public/index.html` away. A frame later, because one waiting page often takes over from another
 * (who is signed in, then the page's own file), and between the two nobody waits for a moment.
 */
function letGo(): void {
  requestAnimationFrame(() => {
    if (waiting === 0) document.getElementById("start-picture")?.remove();
  });
}

/**
 * Keeps the picture for as long as the caller is on screen: a page that only says the app is opening.
 *
 *   useStartPictureStays();
 */
export function useStartPictureStays(): void {
  useEffect(() => {
    waiting += 1;
    return () => {
      waiting -= 1;
      letGo();
    };
  }, []);
}

/**
 * Lets the picture go once the app has started, as soon as nobody keeps it.
 *
 *   useStartPictureGoes(hasFonts && restored);
 */
export function useStartPictureGoes(hasStarted: boolean): void {
  useEffect(() => {
    if (hasStarted) letGo();
  }, [hasStarted]);
}
