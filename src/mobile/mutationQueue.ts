export type MutationQueue = <T>(step: () => Promise<T>) => Promise<T>;

export function createMutationQueue(): MutationQueue {
  let tail: Promise<unknown> = Promise.resolve();
  return function enqueue<T>(step: () => Promise<T>): Promise<T> {
    const run = tail.then(step);
    tail = run.catch(() => undefined);
    return run;
  };
}
