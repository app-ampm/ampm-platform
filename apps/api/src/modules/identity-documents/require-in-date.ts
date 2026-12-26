import { errors, IDENTITY_ERRORS, indiaDay, type IdentityDocumentRequest } from "@ampm/core";

/**
 * Refuses a document that has run out, by the calendar in India: it proves nothing at a hotel, and is not worth
 * keeping. `path` names its day in the request.
 *
 * @example
 * requireInDate(body, "expiresOn");
 */
export function requireInDate(
  { expiresOn }: Pick<IdentityDocumentRequest, "expiresOn">,
  path: string,
): void {
  if (expiresOn === null || expiresOn >= indiaDay(new Date())) return;
  throw errors.validation([{ path, message: IDENTITY_ERRORS.expired }]);
}
