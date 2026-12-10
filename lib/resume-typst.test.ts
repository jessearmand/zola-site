import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";

import {
  escapeTypstText,
  formatUrlForTypst,
  markdownToResumeTypst,
  parseResumeBlocks,
  parseRoleHeader,
  renderInlineTypst,
  stripFrontMatter,
} from "./resume-typst.ts";

describe("stripFrontMatter", () => {
  it("strips TOML front matter and preserves body content", () => {
    const md = `+++\ntitle = "Resume"\npath = "resume"\n+++\n\nJesse Armand Iswaraputra\n`;
    assert.equal(stripFrontMatter(md), "Jesse Armand Iswaraputra");
  });

  it("handles CRLF line endings", () => {
    const md = '+++\r\ntitle = "Resume"\r\n+++\r\n\r\nLine 1\r\nLine 2\r\n';
    assert.equal(stripFrontMatter(md), "Line 1\nLine 2");
  });
});

describe("parseRoleHeader", () => {
  it("parses Present and bounded date ranges", () => {
    assert.deepEqual(
      parseRoleHeader(
        "**February 2019 to Present, Screening Eagle Dreamlab Pte. Ltd. Singapore, Senior Software Engineer**",
      ),
      {
        dates: "February 2019 to Present",
        title: "Screening Eagle Dreamlab Pte. Ltd. Singapore, Senior Software Engineer",
      },
    );
    assert.deepEqual(
      parseRoleHeader(
        "**April 2016 to February 2019, CoolPay (SEA) Pte Ltd., Singapore, iOS Engineer**",
      ),
      {
        dates: "April 2016 to February 2019",
        title: "CoolPay (SEA) Pte Ltd., Singapore, iOS Engineer",
      },
    );
  });

  it("returns null for non-role bold headings", () => {
    assert.equal(parseRoleHeader("**Career**"), null);
  });
});

describe("formatUrlForTypst", () => {
  it("escapes // so Typst never parses URLs as line comments", () => {
    const formatted = formatUrlForTypst("https://screeningeagle.com");
    assert.equal(formatted.includes("//"), false);
    assert.ok(formatted.includes(":\\u{2060}\\/\\u{2060}\\/\\u{2060}"));
  });

  it("blocks breaks after -, ?, =, . and inside :// while allowing breaks after path /", () => {
    const formatted = formatUrlForTypst(
      "https://itunes.apple.com/sg/app/touch%C3%A9-manage-your-wallet/id1187134351?mt=8",
    );
    assert.ok(formatted.includes(":\\u{2060}\\/\\u{2060}\\/\\u{2060}"));
    assert.ok(formatted.includes("itunes.\\u{2060}apple.\\u{2060}com"));
    assert.ok(formatted.includes("\\/\\u{200B}sg\\/\\u{200B}app\\/\\u{200B}"));
    assert.ok(formatted.includes("-\\u{2060}manage-\\u{2060}your-\\u{2060}wallet"));
    assert.ok(formatted.includes("?\\u{2060}mt=\\u{2060}8"));
  });

  it("does not emit a trailing break opportunity after a final slash", () => {
    const formatted = formatUrlForTypst("http://www.docker.com/");
    assert.equal(formatted.endsWith("\\u{200B}"), false);
    assert.ok(formatted.endsWith("\\/"));
  });
});

describe("renderInlineTypst and escapeTypstText", () => {
  it("renders emails as clickable mailto links and escapes @", () => {
    assert.equal(
      renderInlineTypst("email: jesse@jessearmand.com"),
      'email: #link("mailto:jesse@jessearmand.com")[jesse\\@\\u{2060}jessearmand.\\u{2060}com]',
    );
  });

  it("renders parenthesized URLs without swallowing closing parens or trailing periods", () => {
    const rendered = renderInlineTypst(
      "Screening Eagle (https://screeningeagle.com) and docker (http://www.docker.com/).",
    );
    assert.ok(rendered.includes('(#link("https://screeningeagle.com")['));
    assert.ok(rendered.includes('](#link("http://www.docker.com/")[') === false);
    assert.ok(rendered.includes('(#link("http://www.docker.com/")['));
    assert.ok(rendered.endsWith(")."));
  });

  it("escapes Typst markup metacharacters and comment sequences in plain text", () => {
    assert.equal(
      escapeTypstText("C# & 100% // note *bold* _it_ <tag>"),
      "C\\# & 100% \\/\\/ note \\*bold\\* \\_it\\_ \\<tag\\>",
    );
  });
});

describe("parseResumeBlocks", () => {
  it("splits Education from an immediately following degree line with no blank line", () => {
    const blocks = parseResumeBlocks(
      "Education\n2002 - 2006, Bachelor’s degree in Electrical Engineering.",
    );
    assert.deepEqual(blocks, [
      { type: "section", title: "Education" },
      {
        type: "paragraph",
        lines: ["2002 - 2006, Bachelor’s degree in Electrical Engineering."],
      },
    ]);
  });

  it("handles mixed - and * bullets and attaches descriptions under single-item app bullets", () => {
    const md = [
      "- First dash item",
      "* Second star item",
      "",
      "Apps that have been developed:",
      "",
      "* Led app A (https://example.com/a)",
      "",
      "Worked on backend API integration.",
      "",
      "* Led app B (https://example.com/b)",
      "",
      "Worked on UI and data management.",
    ].join("\n");

    const blocks = parseResumeBlocks(md);
    assert.equal(blocks[0]?.type, "list");
    assert.equal(blocks[0].type === "list" && blocks[0].items.length, 2);
    assert.equal(blocks[1]?.type, "paragraph");
    assert.equal(blocks[2]?.type, "list");
    if (blocks[2]?.type === "list") {
      assert.equal(blocks[2].items.length, 2);
      assert.equal(blocks[2].items[0]?.description, "Worked on backend API integration.");
      assert.equal(blocks[2].items[1]?.description, "Worked on UI and data management.");
    }
  });

  it("keeps stacked news URLs separate from a preceding single-item bullet", () => {
    const md = [
      "* Sole developer of iOS apps: Pixamid and Mappr",
      "Cartomapic (https://twitter.com/Cartomapic).",
      "",
      "A few web URLs or news that showcase these apps:",
      "http://thenextweb.com/apps/2011/03/25/pixamid/",
      "http://www.brighthub.com/mobile/iphone/reviews/116776.aspx",
    ].join("\n");

    const blocks = parseResumeBlocks(md);
    assert.equal(blocks.length, 2);
    assert.equal(blocks[0]?.type, "list");
    if (blocks[0]?.type === "list") {
      assert.equal(blocks[0].items[0]?.description, undefined);
      assert.ok(blocks[0].items[0]?.text.includes("Pixamid and Mappr Cartomapic"));
    }
    assert.equal(blocks[1]?.type, "paragraph");
  });
});

describe("markdownToResumeTypst on content/pages/resume.md", () => {
  it("generates complete Typst markup matching the approved layout choices", async () => {
    const resumeMd = await fs.readFile(
      path.join(process.cwd(), "content", "pages", "resume.md"),
      "utf-8",
    );
    const typst = markdownToResumeTypst(resumeMd);

    // Page setup, Inter 10pt, subtle footer
    assert.ok(typst.includes('paper: "a4"'));
    assert.ok(typst.includes("margin: (x: 18mm, y: 17mm)"));
    assert.ok(typst.includes('font: "Inter"'));
    assert.ok(typst.includes("size: 10pt"));
    assert.ok(typst.includes("[Jesse Armand Iswaraputra · Resume]"));
    assert.ok(typst.includes('#counter(page).display("1 of 1", both: true)'));

    // Section headings in original Title Case (not all-caps), semibold, 0.01em tracking, sticky
    assert.ok(typst.includes('weight: "semibold", tracking: 0.01em'));
    assert.ok(typst.includes("sticky: true"));
    assert.ok(typst.includes("#section-heading[Contact Information]"));
    assert.ok(typst.includes("#section-heading[Career]"));
    assert.ok(typst.includes("#section-heading[Education]"));
    assert.equal(typst.includes("upper("), false);

    // Role headers with org/role left and dates right
    assert.ok(
      typst.includes(
        "#role-header[Screening Eagle Dreamlab Pte. Ltd. Singapore, Senior Software Engineer][February 2019 to Present]",
      ),
    );
    assert.ok(
      typst.includes(
        "#role-header[PT Universal Data Teknologi, Junior Software Developer][November 2006 to March 2007]",
      ),
    );

    // PDF-only #pagebreak() immediately before Apps that have been developed:
    assert.ok(typst.includes("#pagebreak()\n\n#app-lead[Apps that have been developed:]"));

    // Stacked news URLs separated by Typst line breaks
    assert.ok(
      typst.includes(
        'A few web URLs or news that showcase these apps: \\\n#link("http://thenextweb.com/apps/2011/03/25/pixamid-a-cure-for-disorganized-photographers/")',
      ),
    );

    // Education degree paragraph follows Education heading
    assert.ok(
      typst.includes(
        "#section-heading[Education]\n\n2002 - 2006, Bachelor’s degree in Electrical Engineering",
      ),
    );

    // No unescaped `//` inside any #link(...)[...] display text
    for (const match of typst.matchAll(/#link\("[^"]+"\)\[([^\]]+)\]/g)) {
      assert.equal(match[1]!.includes("//"), false, `Unescaped // in ${match[0]}`);
    }
  });
});
