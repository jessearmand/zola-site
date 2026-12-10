/**
 * Converts `content/pages/resume.md` into Typst markup for build-time PDF generation.
 *
 * Kept free of external and local `.js` imports so `node --experimental-strip-types`
 * can run the CLI script and unit tests directly.
 */

export type RoleHeader = {
  title: string;
  dates: string;
};

export type BulletItem = {
  text: string;
  description?: string;
};

export type ResumeBlock =
  | { type: "name"; text: string }
  | { type: "section"; title: string }
  | { type: "role"; title: string; dates: string }
  | { type: "paragraph"; lines: string[] }
  | { type: "list"; items: BulletItem[] };

const SECTION_HEADINGS = new Set(["Contact Information", "Career", "Education"]);

const MONTHS =
  "January|February|March|April|May|June|July|August|September|October|November|December";

const ROLE_HEADER_RE = new RegExp(
  `^((?:${MONTHS})\\s+\\d{4}\\s+to\\s+(?:Present|(?:${MONTHS})\\s+\\d{4})),\\s+(.+)$`,
);

const STANDALONE_URL_RE = /^https?:\/\/\S+$/;
const PAGEBREAK_BEFORE_TEXT = "Apps that have been developed:";

const URL_NO_BREAK_AFTER = new Set(["-", "?", "=", ".", "%", "&", ":", "#", "_", "+", "~"]);

/** Removes TOML (`+++`) or YAML (`---`) front matter from the start of a Markdown document. */
export function stripFrontMatter(markdown: string): string {
  const normalized = markdown.replace(/\r\n?/g, "\n");
  return normalized.replace(/^(?:\+\+\+[\s\S]*?\+\+\+|---[\s\S]*?---)\s*/, "").trim();
}

/** Escapes characters that have special meaning inside Typst string literals `"..."`. */
export function escapeTypstString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/** Escapes characters that have special meaning in Typst markup mode `[...]`. */
export function escapeTypstText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/([#$*_<>@~[\]`])/g, "\\$1")
    .replace(/\/\//g, "\\/\\/")
    .replace(/\/\*/g, "\\/\\*")
    .replace(/^(\s*)([=+-])(\s)/gm, "$1\\$2$3");
}

function escapeUrlChar(ch: string): string {
  if (/^[\\#$*_<>@~[\]`/]$/.test(ch)) {
    return `\\${ch}`;
  }
  return ch;
}

/**
 * Formats a URL for Typst link content `[...]`:
 * - Escapes `/` so `//` is never parsed as a Typst line comment.
 * - Blocks line breaks inside `://` and after `-`, `?`, `=`, `.` (and other URL punctuation).
 * - Allows line breaks only after non-trailing path `/` characters via U+200B.
 */
export function formatUrlForTypst(url: string): string {
  const schemeMatch = url.match(/^([A-Za-z][A-Za-z0-9+.-]*):\/\/(.*)$/);
  let out = "";
  let rest = url;

  if (schemeMatch) {
    const [, scheme, remainder] = schemeMatch;
    for (const ch of scheme) {
      out += escapeUrlChar(ch);
      if (URL_NO_BREAK_AFTER.has(ch)) {
        out += "\\u{2060}";
      }
    }
    out += ":\\u{2060}\\/\\u{2060}\\/\\u{2060}";
    rest = remainder;
  }

  for (let i = 0; i < rest.length; i++) {
    const ch = rest[i]!;
    const hasNext = i < rest.length - 1;
    if (ch === "/") {
      out += "\\/";
      if (hasNext) {
        out += rest[i + 1] === "/" ? "\\u{2060}" : "\\u{200B}";
      }
    } else if (URL_NO_BREAK_AFTER.has(ch)) {
      out += escapeUrlChar(ch);
      if (hasNext) {
        out += "\\u{2060}";
      }
    } else {
      out += escapeUrlChar(ch);
    }
  }

  return out;
}

function formatEmailForTypst(email: string): string {
  let out = "";
  for (let i = 0; i < email.length; i++) {
    const ch = email[i]!;
    const hasNext = i < email.length - 1;
    out += escapeUrlChar(ch);
    if (hasNext && (URL_NO_BREAK_AFTER.has(ch) || ch === "@")) {
      out += "\\u{2060}";
    }
  }
  return out;
}

function trimUrlTrailingPunctuation(rawUrl: string): { url: string; trailing: string } {
  let url = rawUrl;
  let trailing = "";
  while (url.length > 0 && /[.,;:!?]$/.test(url)) {
    trailing = url[url.length - 1]! + trailing;
    url = url.slice(0, -1);
  }
  return { url, trailing };
}

const INLINE_TOKEN_RE =
  /\[([^\]]+)\]\((https?:\/\/[^)\s]+|mailto:[^)\s]+)\)|\*\*([^*]+)\*\*|(?<!\*)\*([^*\n]+)\*(?!\*)|`([^`]+)`|(https?:\/\/[^\s<>()]+)|(\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b)/g;

/** Converts inline Markdown (links, URLs, emails, emphasis, code) to Typst markup. */
export function renderInlineTypst(text: string): string {
  let result = "";
  let lastIndex = 0;

  for (const match of text.matchAll(INLINE_TOKEN_RE)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      result += escapeTypstText(text.slice(lastIndex, index));
    }

    const [full, mdLabel, mdHref, boldText, italicText, codeText, rawUrl, email] = match;
    if (mdLabel !== undefined && mdHref !== undefined) {
      const display = /^https?:\/\//.test(mdLabel)
        ? formatUrlForTypst(mdLabel)
        : renderInlineTypst(mdLabel);
      result += `#link("${escapeTypstString(mdHref)}")[${display}]`;
    } else if (boldText !== undefined) {
      result += `#strong[${renderInlineTypst(boldText)}]`;
    } else if (italicText !== undefined) {
      result += `#emph[${renderInlineTypst(italicText)}]`;
    } else if (codeText !== undefined) {
      result += `#raw("${escapeTypstString(codeText)}")`;
    } else if (rawUrl !== undefined) {
      const { url, trailing } = trimUrlTrailingPunctuation(rawUrl);
      result += `#link("${escapeTypstString(url)}")[${formatUrlForTypst(url)}]`;
      if (trailing) {
        result += escapeTypstText(trailing);
      }
    } else if (email !== undefined) {
      result += `#link("mailto:${escapeTypstString(email)}")[${formatEmailForTypst(email)}]`;
    } else {
      result += escapeTypstText(full);
    }

    lastIndex = index + full.length;
  }

  if (lastIndex < text.length) {
    result += escapeTypstText(text.slice(lastIndex));
  }

  return result;
}

function unwrapBoldLine(line: string): string | null {
  const match = line.trim().match(/^\*\*([^*]+)\*\*$/);
  return match ? match[1]!.trim() : null;
}

function parseSectionHeading(line: string): string | null {
  const trimmed = line.trim();
  const headingMatch = trimmed.match(/^#{1,6}\s+(.+)$/);
  if (headingMatch) {
    return headingMatch[1]!.trim();
  }
  const bold = unwrapBoldLine(trimmed);
  if (bold && SECTION_HEADINGS.has(bold)) {
    return bold;
  }
  if (SECTION_HEADINGS.has(trimmed)) {
    return trimmed;
  }
  return null;
}

/** Parses a bold or plain role header line (`Month YYYY to Present/Month YYYY, Org, Title`). */
export function parseRoleHeader(line: string): RoleHeader | null {
  const unwrapped = unwrapBoldLine(line) ?? line.trim();
  const match = unwrapped.match(ROLE_HEADER_RE);
  if (!match) {
    return null;
  }
  return {
    dates: match[1]!.trim(),
    title: match[2]!.trim(),
  };
}

function isBulletLine(line: string): boolean {
  return /^[-*]\s+/.test(line);
}

function isRoleHeaderLine(line: string): boolean {
  const bold = unwrapBoldLine(line);
  return bold !== null && parseRoleHeader(bold) !== null;
}

function hasStandaloneUrlLine(lines: readonly string[]): boolean {
  return lines.some((line) => STANDALONE_URL_RE.test(line.trim()));
}

/** Parses resume Markdown (after front matter) into structured blocks. */
export function parseResumeBlocks(markdown: string): ResumeBlock[] {
  const body = stripFrontMatter(markdown);
  if (!body) {
    return [];
  }

  const rawLines = body.split("\n");
  const blocks: ResumeBlock[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const line = rawLines[i]!;
    if (line.trim() === "") {
      i++;
      continue;
    }

    const sectionTitle = parseSectionHeading(line);
    if (sectionTitle !== null) {
      blocks.push({ type: "section", title: sectionTitle });
      i++;
      continue;
    }

    if (isRoleHeaderLine(line)) {
      const role = parseRoleHeader(line)!;
      blocks.push({ type: "role", title: role.title, dates: role.dates });
      i++;
      continue;
    }

    if (isBulletLine(line)) {
      const items: BulletItem[] = [];
      while (i < rawLines.length && isBulletLine(rawLines[i]!)) {
        let itemText = rawLines[i]!.replace(/^[-*]\s+/, "").trim();
        i++;
        while (
          i < rawLines.length &&
          rawLines[i]!.trim() !== "" &&
          !isBulletLine(rawLines[i]!) &&
          parseSectionHeading(rawLines[i]!) === null &&
          !isRoleHeaderLine(rawLines[i]!)
        ) {
          itemText += ` ${rawLines[i]!.trim()}`;
          i++;
        }
        items.push({ text: itemText });
      }
      blocks.push({ type: "list", items });
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < rawLines.length &&
      rawLines[i]!.trim() !== "" &&
      !isBulletLine(rawLines[i]!) &&
      parseSectionHeading(rawLines[i]!) === null &&
      !isRoleHeaderLine(rawLines[i]!)
    ) {
      paraLines.push(rawLines[i]!);
      i++;
    }

    if (blocks.length === 0 && paraLines.length === 1) {
      blocks.push({ type: "name", text: paraLines[0]!.trim() });
    } else {
      blocks.push({ type: "paragraph", lines: paraLines });
    }
  }

  return normalizeBlocks(blocks);
}

/**
 * Attaches prose descriptions directly following single-item app bullets and
 * merges adjacent bullet lists so multi-app sections render as one cohesive list.
 */
function normalizeBlocks(blocks: ResumeBlock[]): ResumeBlock[] {
  const attached: ResumeBlock[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const current = blocks[i]!;
    const next = blocks[i + 1];

    if (
      current.type === "list" &&
      current.items.length === 1 &&
      next?.type === "paragraph" &&
      !hasStandaloneUrlLine(next.lines) &&
      next.lines.join(" ").trim() !== PAGEBREAK_BEFORE_TEXT &&
      !next.lines[0]!.trim().endsWith(":")
    ) {
      attached.push({
        type: "list",
        items: [
          {
            text: current.items[0]!.text,
            description: formatParagraphLines(next.lines),
          },
        ],
      });
      i++;
      continue;
    }

    attached.push(current);
  }

  const merged: ResumeBlock[] = [];
  for (const block of attached) {
    const prev = merged[merged.length - 1];
    if (block.type === "list" && prev?.type === "list") {
      prev.items.push(...block.items);
    } else {
      merged.push(block);
    }
  }

  return merged;
}

function formatParagraphLines(lines: readonly string[]): string {
  let out = "";
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]!;
    const trimmed = raw.trim();
    const rendered = renderInlineTypst(trimmed);
    if (i === 0) {
      out += rendered;
      continue;
    }

    const prevRaw = lines[i - 1]!;
    const prevTrimmed = prevRaw.trim();
    const hardBreak =
      / {2,}$/.test(prevRaw) ||
      STANDALONE_URL_RE.test(prevTrimmed) ||
      STANDALONE_URL_RE.test(trimmed);

    out += hardBreak ? ` \\\n${rendered}` : ` ${rendered}`;
  }
  return out;
}

function buildPreamble(authorName: string): string {
  const escapedName = escapeTypstString(authorName);
  const displayName = escapeTypstText(authorName);

  return `// Generated from content/pages/resume.md by scripts/generate-resume-typst.ts
#set document(
  title: "${escapedName} — Resume",
  author: "${escapedName}",
)

#set page(
  paper: "a4",
  margin: (x: 18mm, y: 17mm),
  footer-descent: 28%,
  footer: context [
    #set text(size: 8.5pt, fill: rgb("#6b7280"))
    #grid(
      columns: (1fr, auto),
      align: (left, right),
      [${displayName} · Resume],
      [#counter(page).display("1 of 1", both: true)],
    )
  ],
)

#set text(
  font: "Inter",
  size: 10pt,
  fill: rgb("#1f2328"),
  lang: "en",
)

#set par(
  leading: 0.56em,
  spacing: 0.65em,
  justify: false,
)

#set list(
  marker: text(fill: rgb("#4b5563"))[•],
  indent: 0.25em,
  body-indent: 0.55em,
  spacing: 0.48em,
)

#show link: it => underline(
  stroke: 0.45pt + rgb("#1a4b8c").transparentize(45%),
  offset: 1.8pt,
  text(fill: rgb("#1a4b8c"), hyphenate: false, it),
)

#let resume-title(name) = block(
  width: 100%,
  below: 8pt,
  text(size: 18pt, weight: "bold", tracking: -0.015em, fill: rgb("#111827"), name),
)

#let section-heading(title) = block(
  width: 100%,
  sticky: true,
  above: 12pt,
  below: 6pt,
  inset: (bottom: 3pt),
  stroke: (bottom: 0.6pt + rgb("#c4cbd4")),
  text(size: 11pt, weight: "semibold", tracking: 0.01em, fill: rgb("#111827"), title),
)

#let role-header(title, dates) = block(
  width: 100%,
  sticky: true,
  above: 10pt,
  below: 4.5pt,
  grid(
    columns: (1fr, auto),
    column-gutter: 1em,
    align: (left + top, right + top),
    text(weight: "semibold", fill: rgb("#111827"), title),
    pad(top: 0.6pt, text(size: 9pt, fill: rgb("#6b7280"), dates)),
  ),
)

#let app-lead(label) = block(
  width: 100%,
  sticky: true,
  above: 2pt,
  below: 5pt,
  text(weight: "medium", fill: rgb("#111827"), label),
)
`;
}

function renderListBlock(items: readonly BulletItem[]): string {
  const lines: string[] = [];
  const hasDescriptions = items.some((item) => item.description !== undefined);

  for (const item of items) {
    const lead = renderInlineTypst(item.text);
    if (item.description !== undefined) {
      lines.push(`- ${lead}\n  #v(2pt)\n  ${item.description}`);
    } else {
      lines.push(`- ${lead}`);
    }
  }

  if (hasDescriptions) {
    return `#block(below: 7pt)[\n#set list(spacing: 0.65em)\n${lines.join("\n")}\n]`;
  }

  return lines.join("\n");
}

/** Converts `content/pages/resume.md` Markdown into a complete Typst source document. */
export function markdownToResumeTypst(markdown: string): string {
  const blocks = parseResumeBlocks(markdown);
  const nameBlock = blocks.find((block) => block.type === "name");
  const authorName = nameBlock ? nameBlock.text : "Resume";

  const chunks: string[] = [buildPreamble(authorName)];

  for (const block of blocks) {
    switch (block.type) {
      case "name":
        chunks.push(`#resume-title[${escapeTypstText(block.text)}]`);
        break;
      case "section":
        chunks.push(`#section-heading[${renderInlineTypst(block.title)}]`);
        break;
      case "role":
        chunks.push(
          `#role-header[${renderInlineTypst(block.title)}][${escapeTypstText(block.dates)}]`,
        );
        break;
      case "paragraph": {
        const plainSingle = block.lines.length === 1 ? block.lines[0]!.trim() : "";
        if (plainSingle === PAGEBREAK_BEFORE_TEXT) {
          chunks.push("#pagebreak()");
          chunks.push(`#app-lead[${renderInlineTypst(plainSingle)}]`);
        } else {
          chunks.push(formatParagraphLines(block.lines));
        }
        break;
      }
      case "list":
        chunks.push(renderListBlock(block.items));
        break;
    }
  }

  return `${chunks.join("\n\n")}\n`;
}
