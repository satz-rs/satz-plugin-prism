const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, readFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const playwright = require("playwright");

const plugin = "prism";
const library = "prismjs";
const root = join(__dirname, "..");
const read = (file) => readFileSync(join(root, file), "utf8");
const browsers = {};
const names = (process.env.BROWSERS || "chromium,firefox,webkit").split(",");
let script, style;

before(async () => {
  const dir = mkdtempSync(join(tmpdir(), plugin + "-"));
  try {
    execFileSync("cargo", ["run", "--locked", "--example", "browser_assets", "--", dir], { cwd: root });
    script = readFileSync(join(dir, plugin + ".js"), "utf8");
    style = readFileSync(join(dir, plugin + ".css"), "utf8");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  for (const name of names) {
    const executablePath = name === "webkit" ? process.env.SATZ_WEBKIT_EXECUTABLE : undefined;
    browsers[name] = await playwright[name].launch({ executablePath });
  }
});
after(async () => { for (const browser of Object.values(browsers)) await browser.close(); });

async function open(t, browser, body, { css = "", js = script, javaScriptEnabled = true } = {}) {
  const context = await browsers[browser].newContext({ colorScheme: "light", javaScriptEnabled });
  t.after(() => context.close());
  context.setDefaultTimeout(5000);
  const external = [], errors = [];
  await context.route("**/*", (route) => {
    const url = route.request().url();
    if (url === "http://satz.test/docs/") {
      const tag = js ? '<script defer src="/docs/client.js"></script>' : "";
      return route.fulfill({ contentType: "text/html", body: `<!doctype html><meta charset="utf-8"><style>${css}</style><style>${style}</style><article>${body}</article>${tag}` });
    }
    if (url === "http://satz.test/docs/client.js") {
      return route.fulfill({ contentType: "text/javascript; charset=utf-8", body: js });
    }
    if (url !== "http://satz.test/favicon.ico") external.push(url);
    return route.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/favicon/.test(m.text())) errors.push(m.text()); });
  await page.goto("http://satz.test/docs/", { waitUntil: "load" });
  t.after(() => assert.deepEqual({ errors, external }, { errors: [], external: [] }));
  const codes = await page.$$eval("pre > code", (all) => all.map((c) => ({
    text: c.textContent, by: c.dataset.satzHighlighted,
    spans: c.querySelectorAll('[class*="hl-"]').length,
    extra: [...c.querySelectorAll("*")].flatMap((e) => e.getAttributeNames()).filter((n) => n !== "class"),
  })));
  return { page, codes };
}

const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// The markup crates/satz-content/src/html.rs writes for both Markdown and AsciiDoc.
const block = (language, text) => `<pre><code${language ? ` class="language-${language}"` : ""}>${escape(text)}\n</code></pre>`;

const samples = {
  html: '<p class="a">x &amp; y</p><!-- c -->', css: "a { color: red; } /* c */", js: 'const a = "x" // c',
  ts: "interface A { b: string }", bash: 'if [ -f x ]; then echo "$HOME"; fi # c', sh: 'echo "hi" # c',
  c: "int main(void) { return 0; } // c", cpp: "class A { public: int b; };", "c++": "class A {};", "c#": "public class A { }",
  diff: "- old\n+ new", dockerfile: "FROM alpine:3\nRUN ls", go: 'func main() { x := "a" }', ini: "[a]\nb = 1",
  java: "public class A { int b = 1; }", json: '{"a": [1, true, null, "b"]}', kotlin: 'fun main() { val a = "b" }',
  markdown: "# Title\n\n**bold** `code`", powershell: 'Get-Item "a" # c', python: "def f(x):\n    return 'é😀' # c",
  ruby: 'def f\n  "a"\nend', rust: "fn main() { let x: u32 = 1; } // c", rs: "struct A;", sql: "SELECT a FROM b WHERE c = 'd';",
  swift: 'let a: String = "b"', toml: '[sync]\ninterval = "30s"', yaml: "a: true\nb: 'c' # d", RUST: "fn f() {}",
};

for (const browser of names) {
  test(`${browser} ${plugin}: colours every shipped language and keeps the text`, async (t) => {
    const entries = Object.entries(samples);
    const r = await open(t, browser, entries.map(([l, t]) => block(l, t)).join(""));
    entries.forEach(([language, text], i) => {
      assert.equal(r.codes[i].text, `${text}\n`, `${language} text`);
      assert.equal(r.codes[i].by, plugin, `${language} not highlighted`);
      assert.deepEqual(r.codes[i].extra, [], `${language} attributes`);
      assert.ok(r.codes[i].spans > 0, `${language} has no themed token`);
    });
  });

  test(`${browser} ${plugin}: leaves everything it should not touch`, async (t) => {
    const server = '<pre><code class="language-rust"><span class="hl-keyword">fn</span> f() {}\n</code></pre>';
    const cases = [block("nosuchlang", "fn main() {}"), block("text", "if x then"), block(null, "fn main() {}"), block("rust", ""), block("extend", "a"),
      block("constructor", "a"), block("__proto__", "a"), server,
      '<pre><code class="my-language-rust">fn f() {}\n</code></pre>', '<pre><code class="language-">fn f() {}\n</code></pre>', `<div data-satz-highlight="off">${block("rust", "fn main() {}")}</div>`, "<p><code>inline</code></p>"];
    const plain = await open(t, browser, cases.join(""), { js: null });
    const r = await open(t, browser, cases.join(""));
    assert.equal(await r.page.locator("article").innerHTML(), await plain.page.locator("article").innerHTML());
  });

  test(`${browser} ${plugin}: hostile code stays text`, async (t) => {
    const text = `<img src=x onerror="window.pwned=1"><script>window.pwned=1</script>&lt;b&gt;`;
    const r = await open(t, browser, ["html", "js", "markdown", "rust"].map((l) => block(l, text)).join(""));
    for (const c of r.codes) assert.equal(c.text, `${text}\n`);
    assert.equal(await r.page.evaluate(() => window.pwned), undefined);
    assert.equal(await r.page.locator("code img, code script").count(), 0);
  });

  test(`${browser} ${plugin}: a page without code, and JavaScript off`, async (t) => {
    const none = await open(t, browser, "<p>No code</p>");
    const notice = await none.page.evaluate(() => window.satzPrismNotice);
    assert.ok(notice.includes(read("node_modules/" + library + "/LICENSE")));
    const off = await open(t, browser, block("rust", "fn main() {}"), { javaScriptEnabled: false });
    assert.equal(await off.page.locator("code").textContent(), "fn main() {}\n");
  });

  test(`${browser} ${plugin}: the theme owns the colours, light and dark`, async (t) => {
    const css = `:root{--satz-code-keyword:rgb(1, 2, 3)}@media(prefers-color-scheme:dark){:root{--satz-code-keyword:rgb(4, 5, 6)}}`;
    const r = await open(t, browser, block("rust", "fn main() {}"), { css });
    const colour = () => r.page.locator(".hl-keyword").first().evaluate((e) => getComputedStyle(e).color);
    assert.equal(await colour(), "rgb(1, 2, 3)");
    await r.page.emulateMedia({ colorScheme: "dark" });
    assert.equal(await colour(), "rgb(4, 5, 6)");
    const own = await open(t, browser, block("rust", "fn main() {}"), { css: ".hl-keyword{color:rgb(7, 8, 9);font-weight:400}" });
    assert.deepEqual(await own.page.locator(".hl-keyword").first().evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).fontWeight]), ["rgb(7, 8, 9)", "400"]);
  });

  test(`${browser}: Prism stays in manual mode without the adapter`, async (t) => {
    const adapter = read("client/adapter.js");
    assert.ok(script.endsWith(adapter));
    const r = await open(t, browser, block("rust", samples.rust), { js: script.slice(0, -adapter.length) });
    assert.equal(await r.page.evaluate(() => Prism.manual && typeof Prism.languages.rust), "object");
    assert.equal(await r.page.locator("pre span").count(), 0);
  });
}
