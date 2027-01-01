// Post-build: render every route to static HTML inside dist/ so GitHub Pages serves real pages
// (titles, meta, JSON-LD and content) to Google, social scrapers and AI crawlers. Also writes sitemap.xml and llms.txt.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const BASE = "/iana-schoolwear";
const SITE = "https://sheedosa.github.io" + BASE;
const dist = new URL("../dist/", import.meta.url).pathname;
const cat = JSON.parse(readFileSync(new URL("../src/data/catalogue.json", import.meta.url)));

const routes = ["/", "/schools", "/size-guide", "/about", "/delivery",
  ...cat.schools.map((s) => `/schools/${s.slug}`),
  ...["all", "plain", "boys", "girls", "accessories", "pe-kit", "bags", "blazers"].map((c) => `/collections/${c}`),
  ...cat.products.map((p) => `/products/${p.handle}`)];

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json", ".ico": "image/x-icon", ".txt": "text/plain", ".xml": "application/xml", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
// Every route starts from the app shell as Vite built it, not from the Home page already written over it.
const shell = readFileSync(join(dist, "index.html"));
const server = createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]).replace(BASE, "") || "/";
  let f = join(dist, p);
  const page = !existsSync(f) || statSync(f).isDirectory();
  res.setHeader("Content-Type", page ? "text/html" : types[extname(f)] ?? "application/octet-stream");
  res.end(page ? shell : readFileSync(f));
});
await new Promise((ok) => server.listen(0, ok)); // any free port
const PORT = server.address().port;

const exe = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
// Every page is rendered as a first visit: no school remembered from the page rendered before it.
await page.addInitScript(() => { try { localStorage.clear(); } catch { /* ignore */ } });
let n = 0;
for (const r of routes) {
  await page.goto(`http://localhost:${PORT}${BASE}${r}`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => document.querySelector("h1") && !document.body.innerText.includes("Loading"), null, { timeout: 10000 }).catch(() => {});
  // React takes this page over as it stands (main.tsx). Two text nodes side by side would be read back as one,
  // so a comment is put between them, as React's own server renderer does.
  await page.evaluate(() => {
    const walk = document.createTreeWalker(document.getElementById("root"), NodeFilter.SHOW_TEXT);
    const pairs = [];
    while (walk.nextNode()) { const n = walk.currentNode; if (n.nextSibling && n.nextSibling.nodeType === 3) pairs.push(n); }
    for (const n of pairs) n.after(document.createComment(""));
  });
  let html = await page.content();
  html = html.replace("<html", `<html data-prerendered="${r}"`); // the address this page was written for
  const out = r === "/" ? join(dist, "index.html") : join(dist, r.slice(1), "index.html");
  mkdirSync(join(out, ".."), { recursive: true });
  writeFileSync(out, "<!doctype html>\n" + html.replace(/^<!doctype html>\s*/i, ""));
  n++;
}
await browser.close(); server.close();

const today = new Date().toISOString().slice(0, 10);
writeFileSync(join(dist, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes.map((r) => `  <url><loc>${SITE}${r === "/" ? "/" : `${r}/`}</loc><lastmod>${today}</lastmod><changefreq>${r.startsWith("/products") ? "weekly" : "monthly"}</changefreq><priority>${r === "/" ? "1.0" : r.startsWith("/schools/") ? "0.9" : "0.7"}</priority></url>`).join("\n")}\n</urlset>\n`);

const schools = cat.schools.map((s) => `- [${s.name}](${SITE}/schools/${s.slug}/): ${s.area}, ${s.productCount < 3 ? "in store only" : `${s.productCount} embroidered items online`}`).join("\n");
writeFileSync(join(dist, "llms.txt"), `# I&A Schoolwear

> Family-run school uniform and clothing shop at 84 Mitcham Road, Tooting, London SW17 9NG, trading since 1993. Supplies embroidered uniform to nine south London schools and plain school basics for any school. In-house embroidery, eco uniform range, Klarna Pay in 3. Standard delivery £4.95 (5 working days), express £7.95 (48 hours), free over £100, drop-off to your child's school £2, click and collect. Open Monday to Sunday 9am to 6pm. Phone 020 8767 8613.

## Schools supplied
${schools}

## Collections
- [All uniform](${SITE}/collections/all/): every item, with filters for school, item type, boys or girls, size and price
- [Plain basics](${SITE}/collections/plain/)
- [Boys](${SITE}/collections/boys/)
- [Girls](${SITE}/collections/girls/)
- [PE kit](${SITE}/collections/pe-kit/)
- [Accessories](${SITE}/collections/accessories/)
- [Bags](${SITE}/collections/bags/)
- [Blazers](${SITE}/collections/blazers/)

## Help
- [Size guide](${SITE}/size-guide/): measure by height, chest, waist and inside leg; size up if between sizes
- [Delivery and returns](${SITE}/delivery/): standard £4.95, express £7.95, free over £100, school drop-off £2, 28-day returns
- [About and eco uniform](${SITE}/about/)

## Facts
- Legal name: I & A Fashions Limited, trading as I & A School Uniform. Company number 07202123.
- Member of the Schoolwear Association and the Federation of Small Businesses.
- 28-day returns. Embroidered items can be exchanged for the same item in a different size.
- Prices are in GBP and include VAT. Product pages carry schema.org Product data.
`);
console.log(`prerendered ${n} routes, sitemap + llms.txt written`);
