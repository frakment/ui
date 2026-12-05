"use client";

import { useEffect } from "react";

import { publicUrl, withBasePath } from "@/config/base-path";
import { ROUTES } from "@/config/routes";
import { SITE } from "@/config/site";

type ToolExecute = (
  input: unknown,
  options: { signal: AbortSignal }
) => Promise<unknown>;

interface ModelContextApi {
  registerTool?: (
    def: {
      description: string;
      execute: ToolExecute;
      inputSchema: Record<string, unknown>;
      name: string;
    },
    options?: { signal: AbortSignal }
  ) => (() => void) | undefined;
}

const getPath = (input: unknown, fallback: string): string => {
  if (
    typeof input === "object" &&
    input !== null &&
    "path" in input &&
    typeof (input as { path: unknown }).path === "string"
  ) {
    return (input as { path: string }).path;
  }

  return fallback;
};

export const resolveDocsPath = (
  requestedPath: string,
  origin: string
): string | null => {
  const destination = new URL(requestedPath, origin);
  if (destination.origin !== origin) {
    return null;
  }
  let decodedPath = destination.pathname;
  for (let depth = 0; depth < 5; depth += 1) {
    let nextPath: string;
    try {
      nextPath = decodeURIComponent(decodedPath);
    } catch {
      return null;
    }
    if (nextPath === decodedPath) {
      break;
    }
    decodedPath = nextPath;
  }
  const normalizedDestination = new URL(decodedPath, origin);
  const docsPaths = [ROUTES.DOCS, withBasePath(ROUTES.DOCS)];
  const isDocsPath = docsPaths.some(
    (docsPath) =>
      normalizedDestination.pathname === docsPath ||
      normalizedDestination.pathname.startsWith(`${docsPath}/`)
  );
  if (normalizedDestination.origin !== origin || !isDocsPath) {
    return null;
  }
  return `${withBasePath(normalizedDestination.pathname)}${destination.search}${destination.hash}`;
};

export const fetchRegistry = async (
  origin: string,
  signal: AbortSignal
): Promise<unknown> => {
  const res = await fetch(publicUrl(ROUTES.REGISTRY, origin), { signal });
  if (!res.ok) {
    return { ok: false, status: res.status };
  }

  return res.json();
};

export const llmsIndexPath = () => withBasePath(ROUTES.LLMS);

export const WebMcpTools = () => {
  useEffect(() => {
    const { modelContext } = navigator as Navigator & {
      modelContext?: ModelContextApi;
    };
    const registerTool = modelContext?.registerTool;
    if (typeof registerTool !== "function") {
      return;
    }

    const ac = new AbortController();
    const cleanups: (() => void)[] = [];

    const register = (def: {
      description: string;
      execute: ToolExecute;
      inputSchema: Record<string, unknown>;
      name: string;
    }) => {
      const maybeCleanup = registerTool(def, { signal: ac.signal });
      if (typeof maybeCleanup === "function") {
        cleanups.push(maybeCleanup);
      }
    };

    register({
      description: `Navigate this tab to a ${SITE.NAME} documentation path (e.g. /docs/installation).`,
      execute: (input) => {
        const requestedPath = getPath(input, ROUTES.DOCS);
        const path = resolveDocsPath(requestedPath, window.location.origin);
        if (!path) {
          return Promise.resolve({
            error: "Only paths within the documentation are allowed.",
            ok: false,
          });
        }

        window.location.assign(path);

        return Promise.resolve({ ok: true, path });
      },
      inputSchema: {
        properties: {
          path: {
            description: "Path beginning with /docs",
            pattern: `^(?:${ROUTES.DOCS}|${withBasePath(ROUTES.DOCS)})(?:/|$)`,
            type: "string",
          },
        },
        type: "object",
      },
      name: `${SITE.NAME}_open_docs`,
    });

    register({
      description:
        "Fetch the published Frakment registry manifest (registry.json) for this site.",
      execute: (_input, { signal }) =>
        fetchRegistry(window.location.origin, signal),
      inputSchema: { properties: {}, type: "object" },
      name: `${SITE.NAME}_fetch_registry`,
    });

    register({
      description: "Open the llms.txt documentation index for this site.",
      execute: () => {
        const path = llmsIndexPath();
        window.location.assign(path);

        return Promise.resolve({ ok: true, path });
      },
      inputSchema: { properties: {}, type: "object" },
      name: `${SITE.NAME}_open_llms_index`,
    });

    return () => {
      ac.abort();
      for (const fn of cleanups) {
        fn();
      }
    };
  }, []);

  return null;
};
