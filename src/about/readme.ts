import { marked } from "marked";
import source from "../../README.md?raw";

export const REPOSITORY = "https://github.com/chuangcaleb/d4";

const [heading, , subtitleText, ...rest] = marked.lexer(source);
const [, title] = (heading?.type === "heading" && /^d4 — (.+)$/.exec(heading.text)) || [];
if (!title || subtitleText?.type !== "paragraph") {
  throw new Error('README.md must start with "# d4 — <title>", then a one-paragraph subtitle');
}

// The README links to files in the repository, which the site doesn't serve.
marked.walkTokens(rest, (token) => {
  if (token.type === "link") token.href = new URL(token.href, `${REPOSITORY}/blob/main/`).href;
});

export const readme = { title, subtitle: subtitleText.text, body: marked.parser(rest) };
