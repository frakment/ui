import { readFileSync } from "node:fs";
const firstLine = readFileSync(process.argv[2], "utf8").split(/\r?\n/)[0].trim();
const re = /^(feat|fix|chore|docs|style|refactor|perf|test|build|ci|revert)(\([^\)]+\))?!?: .{1,}$/;
if (!re.test(firstLine)) {
  console.error("Commit rejected: the message does not follow Conventional Commits.");
  console.error("Example: feat(button): add ghost variant");
  process.exit(1);
}
