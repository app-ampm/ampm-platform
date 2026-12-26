import { randomUUID } from "node:crypto";

import { timedUuid } from "@ampm/core";

/**
 * An id for a record whose id is needed before it is written (data.md: UUID v7), made at `at` or now.
 *
 * @example
 * const id = newId();
 */
export const newId = (at: number = Date.now()): string => timedUuid(randomUUID(), at);
