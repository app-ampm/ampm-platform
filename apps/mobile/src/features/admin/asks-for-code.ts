import { env } from "@/lib/env";

/** Whether this sign-in has an authenticator code to ask for once more (D-447); the local one of development has none. */
export const ASKS_FOR_CODE = env.EXPO_PUBLIC_IDENTITY_PROVIDER === "ampm";
