import { config } from "zod";

/**
 * Zod speeds up its checks with `new Function`, and tries it as each schema is created. The web app's
 * security policy blocks that (D-253), so the app says not to try: the checks themselves are the same.
 * The entry imports this file first, before anything that creates a schema.
 */
config({ jitless: true });
