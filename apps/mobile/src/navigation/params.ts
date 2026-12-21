/** The first of a repeated query param: expo-router hands back string | string[] for any of them. */
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
