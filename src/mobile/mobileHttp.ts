import { apiError, clientError, type MobileAuthError } from "./MobileAuthError";

export const JSON_HEADERS: Readonly<Record<string, string>> = {
  "Content-Type": "application/json",
  Accept: "application/json",
};

interface ParsedBody {
  value: unknown;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Object && Reflect.get(error, "name") === "AbortError";
}

function networkError(): MobileAuthError {
  return clientError("network_error", "API injoignable ou réponse interrompue");
}

export async function send(
  fetchFn: typeof fetch,
  url: string,
  init: RequestInit,
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.delete("Cookie");
  try {
    return await fetchFn(url, { ...init, headers, credentials: "omit", redirect: "error" });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw networkError();
  }
}

async function bodyText(response: Response): Promise<string> {
  try {
    return await response.text();
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw networkError();
  }
}

function parseJson(text: string): ParsedBody | undefined {
  if (text === "") return { value: undefined };
  try {
    return { value: JSON.parse(text) };
  } catch {
    return undefined;
  }
}

export async function readResponse(response: Response): Promise<unknown> {
  const parsed = parseJson(await bodyText(response));
  if (!response.ok) throw apiError(response.status, parsed?.value);
  if (parsed === undefined) throw clientError("invalid_response", "Réponse illisible de l'API");
  return parsed.value;
}
