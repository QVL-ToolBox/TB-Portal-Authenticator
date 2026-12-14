export type QueryParams = Readonly<Record<string, string>>;

export type ParsedQuery = ReadonlyMap<string, readonly string[]>;

export function encodeQuery(params: QueryParams): string {
  return Object.entries(params)
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    .join("&");
}

function decodeComponent(component: string): string | undefined {
  try {
    return decodeURIComponent(component.replace(/\+/g, " "));
  } catch {
    return undefined;
  }
}

function splitSegment(segment: string): [string, string] {
  const separator = segment.indexOf("=");
  return separator === -1
    ? [segment, ""]
    : [segment.slice(0, separator), segment.slice(separator + 1)];
}

export function parseQuery(query: string): ParsedQuery | undefined {
  const params = new Map<string, string[]>();
  for (const segment of query.split("&").filter(Boolean)) {
    const [rawName, rawValue] = splitSegment(segment);
    const name = decodeComponent(rawName);
    const value = decodeComponent(rawValue);
    if (name === undefined || value === undefined) return undefined;
    params.set(name, [...(params.get(name) ?? []), value]);
  }
  return params;
}

export function singleParam(params: ParsedQuery, name: string): string | undefined {
  const values = params.get(name);
  return values?.length === 1 && values[0] !== "" ? values[0] : undefined;
}
