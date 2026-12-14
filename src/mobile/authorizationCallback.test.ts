import { describe, expect, it } from "vitest";
import { readAuthorizationCode } from "./authorizationCallback";
import { MobileAuthError } from "./MobileAuthError";

const REDIRECT_URI = "com.example.app:/oauth/callback";
const HTTPS_REDIRECT_URI = "https://app.example.com/oauth/callback";
const STATE = "Qk3x9_-aZ0Qk3x9_-aZ0Qk3x9_-aZ0Qk3x9_-aZ01";
const CODE = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

function callback(query: string, redirectUri = REDIRECT_URI): string {
  return `${redirectUri}?${query}`;
}

function rejectionCodeOf(callbackUrl: unknown, redirectUri = REDIRECT_URI): string | undefined {
  try {
    readAuthorizationCode(callbackUrl, redirectUri, STATE);
  } catch (error) {
    expect(error).toBeInstanceOf(MobileAuthError);
    return (error as MobileAuthError).code;
  }
  throw new Error(`URL de retour acceptée à tort : ${String(callbackUrl)}`);
}

describe("URL de retour acceptée", () => {
  it("rend le code quand l'URL commence par redirectUri suivi de ? et porte le state attendu", () => {
    expect(
      readAuthorizationCode(callback(`code=${CODE}&state=${STATE}`), REDIRECT_URI, STATE),
    ).toBe(CODE);
  });

  it("accepte les paramètres dans un autre ordre", () => {
    expect(
      readAuthorizationCode(callback(`state=${STATE}&code=${CODE}`), REDIRECT_URI, STATE),
    ).toBe(CODE);
  });

  it("accepte une redirectUri https", () => {
    expect(
      readAuthorizationCode(
        callback(`code=${CODE}&state=${STATE}`, HTTPS_REDIRECT_URI),
        HTTPS_REDIRECT_URI,
        STATE,
      ),
    ).toBe(CODE);
  });

  it("ignore le fragment", () => {
    expect(
      readAuthorizationCode(
        callback(`code=${CODE}&state=${STATE}#state=autre&code=autre`),
        REDIRECT_URI,
        STATE,
      ),
    ).toBe(CODE);
  });
});

describe("URL de retour refusée : chemin et schéma", () => {
  it.each([
    ["sans ?", `${REDIRECT_URI}`],
    ["sans ? avec fragment", `${REDIRECT_URI}#code=${CODE}&state=${STATE}`],
    ["chemin préfixe", `com.example.app:/oauth?code=${CODE}&state=${STATE}`],
    ["chemin avec suffixe", `com.example.app:/oauth/callbackX?code=${CODE}&state=${STATE}`],
    ["sous-chemin", `com.example.app:/oauth/callback/x?code=${CODE}&state=${STATE}`],
    ["barre finale", `com.example.app:/oauth/callback/?code=${CODE}&state=${STATE}`],
    ["autre schéma", `com.evil.app:/oauth/callback?code=${CODE}&state=${STATE}`],
    ["schéma en majuscules", `COM.EXAMPLE.APP:/oauth/callback?code=${CODE}&state=${STATE}`],
    [
      "https au lieu du schéma privé",
      `https://com.example.app/oauth/callback?code=${CODE}&state=${STATE}`,
    ],
    ["préfixe devant redirectUri", `x${REDIRECT_URI}?code=${CODE}&state=${STATE}`],
    ["chaîne vide", ""],
  ])("refuse %s par redirect_mismatch", (_label, url) => {
    expect(rejectionCodeOf(url)).toBe("redirect_mismatch");
  });

  it.each([
    [
      "hôte suffixé",
      `https://app.example.com.evil.example/oauth/callback?code=${CODE}&state=${STATE}`,
    ],
    [
      "identifiants",
      `https://app.example.com@evil.example/oauth/callback?code=${CODE}&state=${STATE}`,
    ],
    ["port explicite", `https://app.example.com:443/oauth/callback?code=${CODE}&state=${STATE}`],
    ["http", `http://app.example.com/oauth/callback?code=${CODE}&state=${STATE}`],
  ])("refuse une redirectUri https altérée par redirect_mismatch : %s", (_label, url) => {
    expect(rejectionCodeOf(url, HTTPS_REDIRECT_URI)).toBe("redirect_mismatch");
  });
});

describe("URL de retour refusée : state", () => {
  it.each([
    ["absent", `code=${CODE}`],
    ["vide", `code=${CODE}&state=`],
    ["sans valeur", `code=${CODE}&state`],
    ["répété identique", `code=${CODE}&state=${STATE}&state=${STATE}`],
    ["répété différent", `code=${CODE}&state=${STATE}&state=autre`],
    ["différent", `code=${CODE}&state=${STATE.slice(0, -1)}X`],
    ["tronqué", `code=${CODE}&state=${STATE.slice(0, -1)}`],
    ["prolongé", `code=${CODE}&state=${STATE}X`],
    ["dans le fragment seulement", `code=${CODE}#state=${STATE}`],
  ])("refuse un state %s par state_mismatch", (_label, query) => {
    expect(rejectionCodeOf(callback(query))).toBe("state_mismatch");
  });
});

describe("URL de retour refusée : code", () => {
  it.each([
    ["absent", `state=${STATE}`],
    ["vide", `code=&state=${STATE}`],
    ["sans valeur", `code&state=${STATE}`],
    ["répété identique", `code=${CODE}&code=${CODE}&state=${STATE}`],
    ["répété différent", `code=${CODE}&code=autre&state=${STATE}`],
    ["dans le fragment seulement", `state=${STATE}#code=${CODE}`],
  ])("refuse un code %s par invalid_callback", (_label, query) => {
    expect(rejectionCodeOf(callback(query))).toBe("invalid_callback");
  });
});

describe("URL de retour refusée : erreur d'autorisation", () => {
  it.each(["access_denied", "invalid_request", "unsupported_response_type"])(
    "termine le flux en erreur sur error=%s",
    (error) => {
      expect(rejectionCodeOf(callback(`error=${error}&state=${STATE}`))).toBe(error);
    },
  );

  it.each(["server_error", "temporarily_unavailable", "evil"])(
    "rend invalid_callback pour une erreur hors liste error=%s",
    (error) => {
      expect(rejectionCodeOf(callback(`error=${error}&state=${STATE}`))).toBe("invalid_callback");
    },
  );

  it("vérifie le state avant de remonter l'erreur reçue", () => {
    expect(rejectionCodeOf(callback("error=access_denied&state=autre"))).toBe("state_mismatch");
    expect(rejectionCodeOf(callback("error=access_denied"))).toBe("state_mismatch");
  });

  it("remonte l'erreur reçue quand le retour porte à la fois code et error", () => {
    expect(rejectionCodeOf(callback(`code=${CODE}&error=access_denied&state=${STATE}`))).toBe(
      "access_denied",
    );
  });
});

describe("URL de retour refusée : encodage et type", () => {
  it.each([
    ["% isolé dans le code", `code=abc%&state=${STATE}`],
    ["% suivi d'un seul chiffre", `code=abc%4&state=${STATE}`],
    ["% non hexadécimal", `code=abc%zz&state=${STATE}`],
    ["UTF-8 invalide", `code=%E0%A4%A&state=${STATE}`],
    ["octet isolé invalide", `code=%FF&state=${STATE}`],
    ["% mal formé dans le state", `code=${CODE}&state=%E0%A4`],
    ["% mal formé dans un nom", `code=${CODE}&state=${STATE}&x%=1`],
  ])("refuse %s par invalid_callback", (_label, query) => {
    expect(rejectionCodeOf(callback(query))).toBe("invalid_callback");
  });

  it.each([
    ["undefined", undefined],
    ["null", null],
    ["un nombre", 42],
    ["un objet", { url: callback(`code=${CODE}&state=${STATE}`) }],
    ["un objet URL", new URL(`https://app.example.com/oauth/callback?code=${CODE}&state=${STATE}`)],
    ["un tableau", [callback(`code=${CODE}&state=${STATE}`)]],
  ])("refuse %s par invalid_callback", (_label, value) => {
    expect(rejectionCodeOf(value, HTTPS_REDIRECT_URI)).toBe("invalid_callback");
  });
});
