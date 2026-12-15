import {
  AppError,
  hotelFormFileRejectionMessage,
  UPLOAD_REFUSAL_MESSAGES,
  uploadRefusalErrorCode,
  type ErrorCode,
  type HotelFormFileRejection,
  type UploadRefusalReason,
} from "@ampm/core";

/*
 * How a refused upload is answered and logged (D-187 §3), for documents and media alike. The person who
 * uploaded the file reads the reason's message from @ampm/core, on the response and on the file field;
 * the content checks' `detail` names the exact rule for the logs only, and may quote what the file
 * itself said (a part name, a link's target), so it is logged with every quoted value masked.
 */

/**
 * A refused upload, carrying why: a content check's reason, `infected` (the antivirus scan) or `over_cap`
 * (over its kind's cap). Answered as the AppError it is; a caller that keeps a record of the refusal (the
 * hotel form's files, D-197 §3) reads the reason.
 */
export class UploadRefusedError extends AppError {
  constructor(
    readonly reason: HotelFormFileRejection,
    code: ErrorCode,
    message: string,
  ) {
    super(code, message, [{ path: "file", message }]);
  }
}

/** The longest detail a log line carries. */
const MAX_DETAIL_LENGTH = 200;

/**
 * The error an upload route answers a refusal with: 415 for a type the upload does not take, 400 for
 * anything refused inside a type it takes, each with the core message, also on `file`.
 *
 * @example
 * if (!result.ok) throw uploadRefusal(result.reason);
 */
export function uploadRefusal(reason: UploadRefusalReason): UploadRefusedError {
  return new UploadRefusedError(
    reason,
    uploadRefusalErrorCode(reason),
    UPLOAD_REFUSAL_MESSAGES[reason],
  );
}

/**
 * A file that failed the antivirus scan: 400, with the core message on `file`.
 *
 * @example
 * if ((await scanner.scan(bytes)) !== "clean") throw infectedRefusal();
 */
export function infectedRefusal(): UploadRefusedError {
  return new UploadRefusedError(
    "infected",
    "validation_failed",
    hotelFormFileRejectionMessage("infected"),
  );
}

/**
 * A file over its kind's cap: 413, naming the cap in MB (D-187 §3).
 *
 * @example
 * if (bytes.length > cap) throw overCapRefusal(cap);
 */
export function overCapRefusal(capBytes: number): UploadRefusedError {
  const mebibytes = Math.floor(capBytes / (1024 * 1024));
  const message = `The file is larger than ${mebibytes} MB, the limit for this type of file.`;
  return new UploadRefusedError("over_cap", "payload_too_large", message);
}

/**
 * A refusal's detail as a log line carries it: every quoted value masked (the checks quote whatever
 * they read from the file, a link's target or an entry's name, which may name a person or a folder),
 * and at most 200 characters.
 *
 * @example
 * loggableDetail('an external image target "file:///C:/Users/…/lawn.jpg"'); // 'an external image target "…"'
 */
export function loggableDetail(detail: string): string {
  return detail.replace(/"(?:[^"\\]|\\.)*"/g, '"…"').slice(0, MAX_DETAIL_LENGTH);
}
