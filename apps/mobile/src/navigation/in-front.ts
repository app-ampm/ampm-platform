import { createContext } from "react";

/** Whether the page this is read on is the one in front, on a phone, whose stack keeps the others drawn under it. */
export const IsInFrontContext = createContext(false);
