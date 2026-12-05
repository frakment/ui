const redirectStatusCodes = new Set([301, 302, 303, 307, 308]);
const maxRegistryRedirects = 5;

export function isLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/gu, "");
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1"
  );
}

export function assertSecureRegistryUrl(
  value: string,
  requireHttps = false
): URL {
  const url = new URL(value);
  if (url.username || url.password || url.hash) {
    throw new Error("Registry URLs must not include credentials or fragments");
  }
  if (url.protocol === "https:") {
    return url;
  }
  if (
    !requireHttps &&
    url.protocol === "http:" &&
    isLoopbackHostname(url.hostname)
  ) {
    return url;
  }
  if (requireHttps) {
    throw new Error("Registry redirects must not downgrade from HTTPS");
  }
  throw new Error(
    "Registry URLs must use HTTPS unless they target localhost, 127.0.0.1, or ::1"
  );
}

export async function fetchRegistryResponse(
  value: string,
  signal: AbortSignal
): Promise<Response> {
  const initialUrl = assertSecureRegistryUrl(value);
  const requireHttps = initialUrl.protocol === "https:";
  let url = initialUrl;

  for (let redirectCount = 0; ; redirectCount += 1) {
    const response = await fetch(url, { redirect: "manual", signal });
    const responseUrl = response.url ? new URL(response.url) : url;
    assertSecureRegistryUrl(responseUrl.href, requireHttps);
    if (responseUrl.href !== url.href) {
      await response.body?.cancel();
      throw new Error("Registry response URL differs from its validated URL");
    }

    if (!redirectStatusCodes.has(response.status)) {
      return response;
    }

    const location = response.headers.get("location");
    if (!location) {
      return response;
    }
    if (redirectCount >= maxRegistryRedirects) {
      await response.body?.cancel();
      throw new Error("Registry exceeded the redirect limit");
    }

    const nextUrl = new URL(location, url);
    if (nextUrl.username || nextUrl.password || nextUrl.hash) {
      await response.body?.cancel();
      throw new Error(
        "Registry redirects must not include credentials or fragments"
      );
    }
    assertSecureRegistryUrl(nextUrl.href, requireHttps);
    await response.body?.cancel();
    url = nextUrl;
  }
}

export async function readLimitedResponse(
  response: Response,
  maxBytes: number,
  source: string
): Promise<Buffer> {
  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    await response.body?.cancel();
    throw new Error(`Response from ${source} is too large`);
  }

  if (!response.body) {
    return Buffer.alloc(0);
  }

  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new Error(`Response from ${source} is too large`);
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks, totalBytes);
}
