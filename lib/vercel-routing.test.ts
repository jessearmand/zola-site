import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";

interface VercelRedirect {
  source: string;
  destination: string;
  permanent?: boolean;
  statusCode?: number;
}

interface VercelConfig {
  trailingSlash?: boolean;
  redirects?: VercelRedirect[];
}

const ROOT = process.cwd();

/**
 * Compiles Vercel's `/:path(<regex>)` redirect source into the anchored
 * regular expression produced by `@vercel/routing-utils` (`path-to-regexp`).
 */
function compileNamedParamRedirect(source: string): RegExp {
  const match = /^\/:path\((.+)\)$/.exec(source);
  assert.ok(match, `Expected /:path(<regex>) source, got: ${source}`);
  return new RegExp(`^(?:/(${match[1]}))$`);
}

function applyRedirect(rule: VercelRedirect, pathname: string): string | null {
  const re = compileNamedParamRedirect(rule.source);
  const match = re.exec(pathname);
  if (!match) return null;
  return rule.destination.replace(":path", match[1]!);
}

describe("vercel.json trailing-slash redirect", () => {
  it("uses an explicit 301 redirect instead of global trailingSlash", async () => {
    const raw = await fs.readFile(path.join(ROOT, "vercel.json"), "utf-8");
    const config = JSON.parse(raw) as VercelConfig;

    assert.equal(config.trailingSlash, undefined);
    assert.ok(Array.isArray(config.redirects) && config.redirects.length >= 1);

    const rule = config.redirects[0]!;
    assert.equal(rule.statusCode, 301);
    assert.equal(rule.permanent, undefined);
    assert.equal(rule.destination, "/:path/");
  });

  it("redirects no-slash page paths (including all blog posts) to trailing-slash URLs", async () => {
    const raw = await fs.readFile(path.join(ROOT, "vercel.json"), "utf-8");
    const config = JSON.parse(raw) as VercelConfig;
    const rule = config.redirects![0]!;

    const contentFiles = await fs.readdir(path.join(ROOT, "content"));
    const postPaths = contentFiles
      .filter((name) => /^\d{4}-\d{2}-\d{2}-.+\.md$/.test(name))
      .map(
        (name) =>
          `/${name
            .replace(/^\d{4}-\d{2}-\d{2}-/, "")
            .replace(/\.md$/, "")
            .toLowerCase()}`,
      );

    assert.ok(postPaths.length > 0, "Expected blog posts in content/");

    const shouldRedirect = [
      "/summary",
      "/about",
      "/resume",
      "/chat",
      "/pages",
      "/pages/about",
      "/api-guide",
      ...postPaths,
    ];

    for (const pathname of shouldRedirect) {
      assert.equal(
        applyRedirect(rule, pathname),
        `${pathname}/`,
        `Expected ${pathname} to redirect to ${pathname}/`,
      );
    }
  });

  it("does not redirect root, trailing-slash URLs, API routes, well-known paths, static files, or double slashes", async () => {
    const raw = await fs.readFile(path.join(ROOT, "vercel.json"), "utf-8");
    const config = JSON.parse(raw) as VercelConfig;
    const rule = config.redirects![0]!;

    const shouldNotRedirect = [
      "/",
      "/summary/",
      "/about/",
      "/resume/",
      "/chat/",
      "/pages/",
      "/insta360-ai-separate-track/",
      "/api",
      "/api/chat-proxy",
      "/api/chat-proxy/",
      "/.well-known",
      "/.well-known/search",
      "/_vercel/insights/script.js",
      "/_vercel/speed-insights/vitals",
      "/resume.pdf",
      "/sitemap.xml",
      "/robots.txt",
      "/atom.xml",
      "/chat.css",
      "/chat.js",
      "/chat-activity.js",
      "/chat-citations.js",
      "/chat-history.js",
      "/chat-stream.js",
      "/markdown.js",
      "/style.css",
      "/favicon.ico",
      "/lightning.png",
      "/llms.txt",
      "/search_index.en.js",
      "/elasticlunr.min.js",
      "/404.html",
      "/index.html",
      "/about/index.html",
      "//evil.com",
      "//evil",
      "/pages//about",
    ];

    for (const pathname of shouldNotRedirect) {
      assert.equal(applyRedirect(rule, pathname), null, `Expected ${pathname} NOT to redirect`);
    }
  });
});

describe("canonical URL templates", () => {
  it("emits trailing-slash canonical tags in templates and omits canonical on 404", async () => {
    const indexHtml = await fs.readFile(path.join(ROOT, "templates", "index.html"), "utf-8");
    const notFoundHtml = await fs.readFile(path.join(ROOT, "templates", "404.html"), "utf-8");
    const configToml = await fs.readFile(path.join(ROOT, "config.toml"), "utf-8");

    assert.ok(indexHtml.includes('<link rel="canonical" href="{{ page.permalink | safe }}" />'));
    assert.ok(indexHtml.includes('<link rel="canonical" href="{{ section.permalink | safe }}" />'));
    assert.ok(indexHtml.includes('<link rel="canonical" href="{{ config.base_url | safe }}/" />'));
    assert.ok(notFoundHtml.includes("{% block canonical %}{% endblock canonical %}"));
    assert.ok(configToml.includes('base_url = "https://jessearmand.com"'));
  });
});
