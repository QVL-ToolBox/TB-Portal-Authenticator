import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { AuthPortalLegal } from "../index";
import { currentLocation, findHeading, renderPortalAt, stubAuthApi } from "./authPortalTestKit";
import { TEST_CONFIG } from "./testConfig";

const LEGAL: AuthPortalLegal = {
  cookiePrefix: "essai",
  effectiveDate: "2026-12-24",
  identity: {
    editor: { name: "Éditeur", address: "1 rue du Test" },
    contact: { email: "contact@example.test" },
    publicationDirector: "Direction",
    host: { name: "Hébergeur", address: "2 rue du Test", contact: "hote@example.test" },
    retention: { backupDays: 30 },
  },
};

const destinations = () =>
  within(screen.getByRole("main"))
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));

describe("page de choix des informations légales", () => {
  it("propose les quatre pages, une seule fois chacune, sans session", async () => {
    stubAuthApi();
    renderPortalAt("/informations-legales", { config: { ...TEST_CONFIG, legal: LEGAL } });

    expect(await findHeading("Informations légales")).toBeInTheDocument();
    expect(currentLocation()).toBe("/informations-legales");
    expect(destinations()).toEqual(["/cgu", "/mentions-legales", "/confidentialite", "/cookies"]);
    expect(screen.getByText("Vos données et vos droits")).toBeInTheDocument();
  });

  it("ne propose que les pages servies quand legal est absent", async () => {
    stubAuthApi();
    renderPortalAt("/informations-legales");

    await findHeading("Informations légales");
    expect(destinations()).toEqual(["/cgu", "/mentions-legales"]);
  });
});
