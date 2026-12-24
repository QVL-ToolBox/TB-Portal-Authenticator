export interface Report {
  step(title: string, body: () => Promise<void>): Promise<void>;
  check(label: string, condition: boolean, observed?: string): void;
  note(text: string): void;
  fail(reason: string): void;
  completed(): string[];
  failures(): string[];
  checks(): number;
}

export function createReport(): Report {
  const failed: string[] = [];
  const done: string[] = [];
  let total = 0;
  let currentStep = "";

  const fail = (reason: string) => {
    failed.push(reason);
    console.log(`  [ECHEC] ${reason}`);
  };

  return {
    async step(title, body) {
      currentStep = title;
      const checksBefore = total;
      console.log(`\n=== ${title}`);
      try {
        await body();
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`${title} : étape interrompue (${reason})`, { cause: error });
      }
      if (total === checksBefore) {
        fail(`${title} : aucune vérification exécutée`);
        return;
      }
      done.push(title);
    },
    check(label, condition, observed) {
      total += 1;
      const suffix = observed === undefined ? "" : ` -> observé : ${observed}`;
      if (condition) {
        console.log(`  [OK]    ${label}`);
      } else {
        failed.push(`${currentStep} : ${label}${suffix}`);
        console.log(`  [ECHEC] ${label}${suffix}`);
      }
    },
    note(text) {
      console.log(`  ...     ${text}`);
    },
    fail,
    completed: () => [...done],
    failures: () => [...failed],
    checks: () => total,
  };
}
