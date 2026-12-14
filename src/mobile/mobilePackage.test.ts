import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

const rootDirectory = fileURLToPath(new URL("../../", import.meta.url));
const mobileSourceDirectory = fileURLToPath(new URL("./", import.meta.url));
const mobileDistDirectory = `${rootDirectory}dist/mobile/`;

const FORBIDDEN_IMPORT =
  /(?:from|import)\s*\(?\s*["'](react|react-dom|react-router|react-router-dom|@canop\/ui|@react-native-async-storage)(\/[^"']*)?["']/;
const FORBIDDEN_PERSISTENCE = /\b(localStorage|sessionStorage|AsyncStorage|indexedDB)\b/;
const IMPORT_SPECIFIER =
  /(?:import|export)[^"';]*?from\s*["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)|\bimport\s*["']([^"']+)["']/g;

interface PackageJson {
  exports: Record<string, { types: string; import: string }>;
  peerDependencies: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
}

function packageJson(): PackageJson {
  return JSON.parse(readFileSync(`${rootDirectory}package.json`, "utf8")) as PackageJson;
}

function productionSources(): { name: string; text: string }[] {
  return readdirSync(mobileSourceDirectory)
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
    .map((name) => ({ name, text: readFileSync(`${mobileSourceDirectory}${name}`, "utf8") }));
}

function importSpecifiers(text: string): string[] {
  return [...text.matchAll(IMPORT_SPECIFIER)].map((match) => match[1] ?? match[2] ?? match[3]);
}

function lintStdin(code: string): string {
  try {
    execFileSync(
      process.execPath,
      [
        `${rootDirectory}node_modules/eslint/bin/eslint.js`,
        "--stdin",
        "--stdin-filename",
        "src/mobile/probe.ts",
        "--format",
        "json",
      ],
      { cwd: rootDirectory, input: code, encoding: "utf8" },
    );
    return "[]";
  } catch (error) {
    return String((error as { stdout?: string }).stdout ?? "");
  }
}

describe("sous-export ./mobile", () => {
  it("déclare ./mobile vers dist/mobile/index.js et son .d.ts", () => {
    expect(packageJson().exports["./mobile"]).toEqual({
      types: "./dist/mobile/index.d.ts",
      import: "./dist/mobile/index.js",
    });
  });

  it("garde les exports . et ./server inchangés", () => {
    const { exports } = packageJson();

    expect(exports["."]).toEqual({ types: "./dist/index.d.ts", import: "./dist/index.js" });
    expect(exports["./server"]).toEqual({
      types: "./dist/server/index.d.ts",
      import: "./dist/server/index.js",
    });
  });

  it("rend @canop/ui, react et react-router-dom optionnels", () => {
    const { peerDependencies, peerDependenciesMeta } = packageJson();

    for (const peer of ["@canop/ui", "react", "react-router-dom"]) {
      expect(peerDependencies[peer]).toBeDefined();
      expect(peerDependenciesMeta?.[peer]?.optional).toBe(true);
    }
  });

  it("construit dist/mobile/index.js et dist/mobile/index.d.ts", () => {
    expect(existsSync(`${mobileDistDirectory}index.js`)).toBe(true);
    expect(existsSync(`${mobileDistDirectory}index.d.ts`)).toBe(true);
  });

  it("se charge sous node sans window et expose MobileAuthError", async () => {
    const entry = pathToFileURL(`${mobileDistDirectory}index.js`).href;
    const mobile = (await import(entry)) as Record<string, unknown>;

    expect("window" in globalThis).toBe(false);
    expect(typeof mobile.MobileAuthError).toBe("function");
  });

  it("n'importe dans le bundle que des modules relatifs de dist/mobile", () => {
    const bundled = readdirSync(mobileDistDirectory).filter((name) => name.endsWith(".js"));

    for (const name of bundled) {
      for (const specifier of importSpecifiers(
        readFileSync(`${mobileDistDirectory}${name}`, "utf8"),
      )) {
        expect(specifier, `${name} importe ${specifier}`).toMatch(/^\.\/[^/]+$/);
      }
    }
  });
});

function filesUnder(directory: string, extension: string): string[] {
  return readdirSync(directory, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(extension) && !name.includes(".test."))
    .map((name) => join(directory, name));
}

describe("EXG-54 : le web n'embarque rien du mobile", () => {
  it("n'importe ./mobile ni depuis src/index.ts ni depuis src/server", () => {
    const webSources = [
      `${rootDirectory}src/index.ts`,
      ...filesUnder(`${rootDirectory}src/server`, ".ts"),
    ];

    for (const file of webSources) {
      for (const specifier of importSpecifiers(readFileSync(file, "utf8"))) {
        expect(specifier, `${file} importe ${specifier}`).not.toMatch(/mobile/i);
      }
    }
  });

  it("ne référence ni le module mobile, ni SecureStore, ni MobileAuthError dans dist/index et dist/server", () => {
    const bundles = [
      `${rootDirectory}dist/index.js`,
      `${rootDirectory}dist/index.d.ts`,
      ...filesUnder(`${rootDirectory}dist/server`, ".js"),
      ...filesUnder(`${rootDirectory}dist/server`, ".d.ts"),
    ];

    for (const file of bundles) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/SecureStore|MobileAuthError|createMobileSession|mobile\//);
    }
  });

  it("n'importe ni React ni @canop/ui depuis dist/mobile", () => {
    for (const file of filesUnder(mobileDistDirectory, ".js")) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(FORBIDDEN_IMPORT);
    }
  });
});

describe("TypeScript pur sans persistance", () => {
  it("repère les imports avec from, sans from et dynamiques", () => {
    const text =
      'import "a";\nimport"b";\nimport { c } from "c";\nexport * from "d";\nimport("e");';

    expect(importSpecifiers(text)).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("n'importe ni React, ni react-router-dom, ni @canop/ui, ni le reste de src", () => {
    for (const { name, text } of productionSources()) {
      expect(text, name).not.toMatch(FORBIDDEN_IMPORT);
      for (const specifier of importSpecifiers(text)) {
        expect(specifier, `${name} importe ${specifier}`).toMatch(/^\.\/[^/]+$/);
      }
    }
  });

  it("n'utilise ni localStorage, ni sessionStorage, ni AsyncStorage, ni indexedDB", () => {
    for (const { name, text } of productionSources()) {
      expect(text, name).not.toMatch(FORBIDDEN_PERSISTENCE);
    }
  });

  it.each([
    'import { useState } from "react";',
    'import { Link } from "react-router-dom";',
    'import { Button } from "@canop/ui";',
    'import { safeRedirect } from "../redirect/safeRedirect";',
  ])(
    "fait échouer le lint de src/mobile sur %s",
    (statement) => {
      const report = lintStdin(`${statement}\nexport const probe = 1;\n`);

      expect(report).toContain("no-restricted-imports");
    },
    60_000,
  );
});
