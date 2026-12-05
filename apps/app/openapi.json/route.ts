import { buildOpenApiDocument } from "@/features/agent-discovery/openapi-document";
import { requestOrigin } from "@/features/agent-discovery/request-origin";

export const GET = (request: Request) => {
  const doc = buildOpenApiDocument(requestOrigin(request));

  return Response.json(doc, {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
};
