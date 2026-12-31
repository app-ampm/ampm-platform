import type { AppLogger } from "../logger.service.js";
import { SharedCaches } from "./shared-caches.js";

/** The caches of a process that is alone, for a unit test: nothing is told to anybody. */
export const ownCaches = () => new SharedCaches({ REDIS_URL: undefined }, {} as AppLogger);
