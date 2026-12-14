export interface SingleFlight<T> {
  (): Promise<T>;
  forget(): void;
}

function startTask<T>(task: () => Promise<T>): Promise<T> {
  try {
    return task();
  } catch (error) {
    return Promise.reject(error);
  }
}

export function singleFlight<T>(task: () => Promise<T>): SingleFlight<T> {
  let inFlight: Promise<T> | undefined;
  function run(): Promise<T> {
    if (inFlight !== undefined) return inFlight;
    const started = startTask(task).finally(() => {
      if (inFlight === started) inFlight = undefined;
    });
    inFlight = started;
    return started;
  }
  return Object.assign(run, {
    forget: () => {
      inFlight = undefined;
    },
  });
}
