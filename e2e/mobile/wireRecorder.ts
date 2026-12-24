export interface WireExchange {
  method: string;
  path: string;
  credentials: Request["credentials"];
  sentCookie: boolean;
  authorization: string | null;
  requestBody: string;
  status: number;
  responseHeaders: Headers;
  setCookies: string[];
  responseBody: string;
}

export interface WireRecorder {
  fetch: typeof fetch;
  exchanges: WireExchange[];
  mark(): number;
  since(mark: number): WireExchange[];
  replaceNextBearer(token: string): void;
}

export function createWireRecorder(realFetch: typeof fetch): WireRecorder {
  const exchanges: WireExchange[] = [];
  let pendingBearer: string | undefined;

  const instrumented = async (input: string | URL | Request, init?: RequestInit) => {
    let request = new Request(input, init);
    if (pendingBearer !== undefined && request.headers.has("authorization")) {
      const headers = new Headers(request.headers);
      headers.set("authorization", `Bearer ${pendingBearer}`);
      pendingBearer = undefined;
      request = new Request(request, { headers });
    }
    const requestBody = request.body ? await request.clone().text() : "";
    const response = await realFetch(request);
    exchanges.push({
      method: request.method,
      path: new URL(request.url).pathname,
      credentials: request.credentials,
      sentCookie: request.headers.has("cookie"),
      authorization: request.headers.get("authorization"),
      requestBody,
      status: response.status,
      responseHeaders: response.headers,
      setCookies: response.headers.getSetCookie(),
      responseBody: await response.clone().text(),
    });
    return response;
  };

  return {
    fetch: instrumented,
    exchanges,
    mark: () => exchanges.length,
    since: (mark) => exchanges.slice(mark),
    replaceNextBearer: (token) => {
      pendingBearer = token;
    },
  };
}
