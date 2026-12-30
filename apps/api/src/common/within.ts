/**
 * What a promise answers, or a rejection once `ms` have gone by: for asking something that may never answer.
 *
 * @example
 * await within(1000, redis.exists(key)); // throws "no answer within 1000 ms"
 */
export async function within<T>(ms: number, answer: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const tooLate = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer within ${ms} ms`)), ms);
  });
  try {
    return await Promise.race([answer, tooLate]);
  } finally {
    clearTimeout(timer);
  }
}
