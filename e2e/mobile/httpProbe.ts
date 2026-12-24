export interface ProbeResponse {
  status: number;
  headers: Headers;
  body: string;
}

export async function probe(url: string, init: RequestInit = {}): Promise<ProbeResponse> {
  const response = await fetch(url, { ...init, redirect: "manual" });
  return { status: response.status, headers: response.headers, body: await response.text() };
}

export function postJson(
  url: string,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<ProbeResponse> {
  return probe(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

export function parseJson(text: string): unknown {
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed;
  } catch {
    return undefined;
  }
}
