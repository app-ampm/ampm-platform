/** One client notice's email: its subject, the line that says what happened, and where it leads. */
export interface NoticeEmail {
  readonly subject: string;
  readonly line: string;
  /** The words of the link, e.g. "Open the proposal". */
  readonly action: string;
  /** The app's path the link opens; `{id}` is the notice's subject. */
  readonly path: string;
  /** Opened instead when the notice is not about a hotel's proposal, which has a page of its own. */
  readonly otherwise?: string;
}
