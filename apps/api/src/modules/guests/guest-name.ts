/**
 * A guest's name as it is said.
 *
 * @example
 * fullName({ firstName: "Meera", lastName: "Sharma" }); // "Meera Sharma"
 */
export const fullName = ({
  firstName,
  lastName,
}: {
  readonly firstName: string;
  readonly lastName?: string | null | undefined;
}): string => [firstName, lastName].filter(Boolean).join(" ");
