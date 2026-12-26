import { capitalised, isAppError, WEDDING_FILE_TITLE_MAX, type WeddingFileType } from "@ampm/core";
import type { PickedFile } from "@ampm/ui";

import { titleOfFile } from "@/features/tasks/task-page.format";

import { chosenFileProblem } from "./file-look";

/* The draft of a file on its way to a wedding (D-339): what it is, what it is called, and the file itself. No I/O. */

/** The file a newer copy takes the place of: what it is stays, and its name is where the new one's begins. */
export interface FollowedFile<T extends WeddingFileType> {
  readonly type: T;
  readonly title: string;
}

export interface FileDraft<T extends WeddingFileType> {
  readonly type: T | null;
  readonly title: string;
  readonly file: PickedFile | null;
  /** What the server said against the file as it was sent; gone once anything is changed. */
  readonly refusal: string | null;
}

export type FileDraftErrors = Readonly<Record<"type" | "file" | "title", string | undefined>>;

export const draftOfFile = <T extends WeddingFileType>(
  follows: FollowedFile<T> | null,
): FileDraft<T> => ({
  type: follows?.type ?? null,
  title: follows?.title ?? "",
  file: null,
  refusal: null,
});

/** A file's own name as words: "welcome-dinner_menu.pdf" is "Welcome dinner menu". One with spaces keeps its hyphens. */
function wordsOf(fileName: string): string {
  const title = titleOfFile(fileName);
  const words = title.includes(" ") ? title : title.replace(/([a-z])-(?=[a-z])/gi, "$1 ");
  return capitalised(words.replace(/_+/g, " ").trim()).slice(0, WEDDING_FILE_TITLE_MAX);
}

/** The file is called what it was on their computer until they say otherwise; a name they typed stays. */
export const withFile = <T extends WeddingFileType>(
  { title }: FileDraft<T>,
  file: PickedFile,
): Pick<FileDraft<T>, "file" | "title"> => ({
  file,
  title: title.trim() === "" ? wordsOf(file.name) : title,
});

/** What is wrong with the file itself, known as soon as it is chosen; the rest waits for a press on "send". */
function fileProblem<T extends WeddingFileType>(draft: FileDraft<T>): string | undefined {
  if (draft.refusal) return draft.refusal;
  return (draft.type && draft.file && chosenFileProblem(draft.type, draft.file)) || undefined;
}

export function checkFileDraft<T extends WeddingFileType>(
  draft: FileDraft<T>,
  isSending: boolean,
): FileDraftErrors {
  const file = fileProblem(draft);
  if (!isSending) return { type: undefined, title: undefined, file };
  return {
    type: draft.type ? undefined : "Choose what it is",
    file: draft.file ? file : "Choose a file",
    title: draft.title.trim() === "" ? "Give it a name" : undefined,
  };
}

/** Whether a refusal is about the file that was sent, to be read under it; else it is about the page being out of date. */
export const isAboutTheFile = (error: Error): boolean =>
  isAppError(error) && error.code !== "not_found" && error.code !== "conflict";
