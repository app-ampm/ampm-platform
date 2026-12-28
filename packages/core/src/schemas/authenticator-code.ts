import { z } from "zod";

/**
 * The six digits of the authenticator app, sent once more within a session before what an open laptop alone must not do.
 * Left out where nobody has one: the local sign-in of development. The API says whether it is needed.
 */
export const authenticatorCode = z
  .string()
  .regex(/^\d{6}$/, "Six digits")
  .optional();
