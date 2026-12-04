export const BASE_PATH =
  process.env.NODE_ENV === "production" ? "/frakment" : "";

export function withBasePath(path: string): string {
  return `${BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`;
}
