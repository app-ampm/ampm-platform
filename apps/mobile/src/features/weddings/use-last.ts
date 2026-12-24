import { useState } from "react";

/**
 * What a sheet was last opened for: closing, it keeps the words it had instead of going blank.
 *
 *   const shown = useLast(member); // member is null once the sheet closes
 */
export function useLast<T>(value: T | null): T | null {
  const [last, setLast] = useState(value);
  if (value !== null && value !== last) setLast(value);
  return value ?? last;
}
