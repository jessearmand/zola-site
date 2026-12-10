/**
 * Generates Typst markup for the resume PDF from `content/pages/resume.md`.
 *
 * Usage:
 *   node --experimental-strip-types scripts/generate-resume-typst.ts [input.md] [output.typ]
 */
import fs from "node:fs/promises";
import path from "node:path";

import { markdownToResumeTypst } from "../lib/resume-typst.ts";

const inputPath = process.argv[2] ?? path.join(process.cwd(), "content", "pages", "resume.md");
const outputPath = process.argv[3];

const markdown = await fs.readFile(inputPath, "utf-8");
const typst = markdownToResumeTypst(markdown);

if (outputPath) {
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, typst, "utf-8");
} else {
  process.stdout.write(typst);
}
