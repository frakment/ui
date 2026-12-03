import { Grain } from "@/components/site/grain";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { WebMcpTools } from "@/components/site/web-mcp-tools";
import { agentDocsDirectiveText } from "@/features/agent-discovery/directive";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-svh flex-col bg-(--site-canvas)">
      <blockquote className="sr-only">{agentDocsDirectiveText}</blockquote>
      <WebMcpTools />
      <SiteHeader />
      <Grain />
      <main className="flex flex-1 flex-col">{children}</main>
      <SiteFooter />
    </div>
  );
}
