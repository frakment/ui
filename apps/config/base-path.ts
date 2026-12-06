export const BASE_PATH =
  process.env.NODE_ENV === "production" ? "/frakment" : "";

export function withBasePath(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  if (
    !BASE_PATH ||
    normalizedPath === BASE_PATH ||
    normalizedPath.startsWith(`${BASE_PATH}/`) ||
    normalizedPath.startsWith(`${BASE_PATH}?`) ||
    normalizedPath.startsWith(`${BASE_PATH}#`)
  ) {
    return normalizedPath;
  }

  return `${BASE_PATH}${normalizedPath}`;
}

export function withLocalBasePath(
  path: string | undefined
): string | undefined {
  return path?.startsWith("/") && !path.startsWith("//")
    ? withBasePath(path)
    : path;
}

export function publicUrl(path: string, origin: string): string {
  return new URL(withBasePath(path), origin).toString();
}
