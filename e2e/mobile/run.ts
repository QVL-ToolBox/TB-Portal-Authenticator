import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildApi, startEnvironment, type DemoEnvironment } from "./environment.ts";
import { createReport, type Report } from "./report.ts";

const brickRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const apiDir = path.resolve(process.env.E2E_API_DIR ?? path.join(brickRoot, "..", "TB-Api-Auth"));
const mongoUri = process.env.E2E_MONGO_URI ?? "mongodb://127.0.0.1:27017";

interface Section {
  name: string;
  steps: readonly string[];
  run(env: DemoEnvironment, report: Report): Promise<void>;
}

async function loadSections(): Promise<Section[]> {
  const mobile = await import("./mobileScenario.ts");
  const web = await import("./webScenario.ts");
  return [
    { name: "mobile", steps: mobile.MOBILE_STEPS, run: mobile.runMobileScenario },
    { name: "web", steps: web.WEB_STEPS, run: web.runWebScenario },
  ];
}

async function runSection(section: Section, env: DemoEnvironment, report: Report) {
  const checksBefore = report.checks();
  try {
    await section.run(env, report);
  } catch (error) {
    report.fail(`scénario ${section.name} : ${error instanceof Error ? error.message : error}`);
  }
  if (report.checks() === checksBefore) {
    report.fail(`scénario ${section.name} : aucune vérification exécutée`);
  }
  const completed = report.completed();
  for (const step of section.steps.filter((title) => !completed.includes(title))) {
    report.fail(`scénario ${section.name} : étape non menée à terme : ${step}`);
  }
}

async function main(): Promise<number> {
  if (!existsSync(path.join(brickRoot, "dist", "mobile", "index.js"))) {
    console.error("dist/mobile absent : lancer `npm run build` dans la brique.");
    return 2;
  }
  if (!existsSync(path.join(apiDir, "Cargo.toml"))) {
    console.error(`TB-Api-Auth introuvable : ${apiDir} (variable E2E_API_DIR).`);
    return 2;
  }

  console.log(`API      : ${apiDir}`);
  console.log(`MongoDB  : ${mongoUri}`);
  const binary = buildApi(apiDir);
  const sections = await loadSections();
  const env = await startEnvironment(binary, { apiDir, mongoUri });
  console.log(`Base     : ${env.database}`);
  console.log(`apiRoot  : ${env.apiRoot} (relais local qui retire /api/auth vers l'API)`);
  console.log(`Journaux : ${env.workDir}`);

  const report = createReport();
  try {
    for (const section of sections) await runSection(section, env, report);
  } finally {
    await env.stop();
  }

  const failures = report.failures();
  const expected = sections.reduce((count, section) => count + section.steps.length, 0);
  console.log(
    `\n${report.completed().length}/${expected} étapes menées à terme, ${report.checks()} vérifications, ${failures.length} échec(s).`,
  );
  for (const failure of failures) console.log(`  - ${failure}`);
  console.log(failures.length === 0 ? "DÉMONSTRATION VERTE" : "DÉMONSTRATION ROUGE");
  return failures.length === 0 ? 0 : 1;
}

process.exitCode = await main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  return 2;
});
