/**
 * "Good morning, Eva", by the hour of the reader's own day, to the first name.
 *
 *   dayGreeting(new Date(), "Eva Mehta") // "Good morning, Eva"
 */
export function dayGreeting(now: Date, name: string): string {
  const hour = now.getHours();
  const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  const first = name.trim().split(/\s+/)[0];
  return first ? `Good ${part}, ${first}` : `Good ${part}`;
}
