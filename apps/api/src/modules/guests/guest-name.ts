export interface NamedGuest {
  readonly firstName: string;
  readonly lastName?: string | null | undefined;
}

/**
 * A guest's name as it is said.
 *
 * @example
 * fullName({ firstName: "Meera", lastName: "Sharma" }); // "Meera Sharma"
 */
export const fullName = ({ firstName, lastName }: NamedGuest): string =>
  [firstName, lastName].filter(Boolean).join(" ");
