import { defineConfig } from "fumadocs-mdx/config";
import { rehypePrettyCode } from "rehype-pretty-code";
import { transformers } from "@/lib/highlight-code";
import { remarkFrakmentCommand } from "@/lib/remark-frakment-command";

export default defineConfig({
  mdxOptions: {
    rehypePlugins: (plugins) => {
      plugins.shift();
      plugins.push([
        rehypePrettyCode,
        {
          theme: {
            dark: "github-dark",
            light: "github-light-default",
          },
          transformers,
        },
      ]);

      return plugins;
    },
    remarkPlugins: (plugins) => {
      plugins.push(remarkFrakmentCommand);
      return plugins;
    },
  },
});
