import { describe, expect, it } from "vitest";
import { singleFlight } from "./singleFlight";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

function controlledTask<T>() {
  const runs: ReturnType<typeof deferred<T>>[] = [];
  const task = () => {
    const run = deferred<T>();
    runs.push(run);
    return run.promise;
  };
  return { runs, task };
}

function fiveConcurrentCalls<T>(call: () => Promise<T>): Promise<PromiseSettledResult<T>[]> {
  return Promise.allSettled(Array.from({ length: 5 }, () => call()));
}

describe("vol unique", () => {
  it("ne lance qu'une tâche pour 5 appels concurrents et leur rend le même résultat", async () => {
    const { runs, task } = controlledTask<string>();
    const call = singleFlight(task);

    const results = fiveConcurrentCalls(call);
    runs[0].resolve("jeton");

    expect(runs).toHaveLength(1);
    expect(await results).toEqual(Array(5).fill({ status: "fulfilled", value: "jeton" }));
  });

  it("rend la même erreur aux 5 appels concurrents quand la tâche échoue", async () => {
    const { runs, task } = controlledTask<string>();
    const call = singleFlight(task);
    const failure = new Error("invalid_grant");

    const results = fiveConcurrentCalls(call);
    runs[0].reject(failure);

    expect(runs).toHaveLength(1);
    expect(await results).toEqual(Array(5).fill({ status: "rejected", reason: failure }));
  });

  it("relance une nouvelle tâche après un succès", async () => {
    const { runs, task } = controlledTask<string>();
    const call = singleFlight(task);

    const first = call();
    runs[0].resolve("premier");
    await first;
    const second = call();
    runs[1].resolve("second");

    expect(runs).toHaveLength(2);
    await expect(second).resolves.toBe("second");
  });

  it("relance une nouvelle tâche après un échec", async () => {
    const { runs, task } = controlledTask<string>();
    const call = singleFlight(task);

    const first = call();
    runs[0].reject(new Error("réseau"));
    await expect(first).rejects.toThrow("réseau");
    const second = call();
    runs[1].resolve("reprise");

    expect(runs).toHaveLength(2);
    await expect(second).resolves.toBe("reprise");
  });

  it("partage la tâche en cours avec un appel arrivé pendant qu'elle tourne", async () => {
    const { runs, task } = controlledTask<number>();
    const call = singleFlight(task);

    const first = call();
    await Promise.resolve();
    const late = call();
    runs[0].resolve(7);

    expect(runs).toHaveLength(1);
    await expect(Promise.all([first, late])).resolves.toEqual([7, 7]);
  });

  it("rend une promesse rejetée quand la tâche lève de façon synchrone, puis relance", async () => {
    const failure = new Error("levée synchrone");
    let calls = 0;
    const call = singleFlight(() => {
      calls += 1;
      if (calls === 1) throw failure;
      return Promise.resolve("reprise");
    });

    let firstCall: Promise<string> | undefined;
    expect(() => {
      firstCall = call();
    }).not.toThrow();
    await expect(firstCall).rejects.toBe(failure);
    await expect(call()).resolves.toBe("reprise");
    expect(calls).toBe(2);
  });
});
