interface StoredCookie {
  value: string;
  path: string;
}

export interface CookieJar {
  store(response: Response): void;
  header(url: string): string | undefined;
  names(): string[];
  value(name: string): string | undefined;
}

function isExpired(attributes: Map<string, string>): boolean {
  const maxAge = attributes.get("max-age");
  if (maxAge !== undefined && Number(maxAge) <= 0) return true;
  const expires = attributes.get("expires");
  return expires !== undefined && Date.parse(expires) <= Date.now();
}

function parseSetCookie(line: string): {
  name: string;
  value: string;
  attributes: Map<string, string>;
} {
  const [pair, ...rest] = line.split(";");
  const separator = pair.indexOf("=");
  const attributes = new Map<string, string>();
  for (const attribute of rest) {
    const [key, ...value] = attribute.trim().split("=");
    attributes.set(key.toLowerCase(), value.join("="));
  }
  return {
    name: pair.slice(0, separator).trim(),
    value: pair.slice(separator + 1).trim(),
    attributes,
  };
}

export function createCookieJar(): CookieJar {
  const cookies = new Map<string, StoredCookie>();
  return {
    store(response) {
      for (const line of response.headers.getSetCookie()) {
        const { name, value, attributes } = parseSetCookie(line);
        if (value === "" || isExpired(attributes)) {
          cookies.delete(name);
        } else {
          cookies.set(name, { value, path: attributes.get("path") || "/" });
        }
      }
    },
    header(url) {
      const { pathname } = new URL(url);
      const matching = [...cookies.entries()].filter(([, cookie]) =>
        pathname.startsWith(cookie.path),
      );
      if (matching.length === 0) return undefined;
      return matching.map(([name, cookie]) => `${name}=${cookie.value}`).join("; ");
    },
    names() {
      return [...cookies.keys()];
    },
    value(name) {
      return cookies.get(name)?.value;
    },
  };
}
